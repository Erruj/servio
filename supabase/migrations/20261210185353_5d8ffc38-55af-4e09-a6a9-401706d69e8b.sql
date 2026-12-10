CREATE TABLE public.mail_sync_state (connection_id uuid PRIMARY KEY REFERENCES public.email_connections(id) ON DELETE CASCADE, provider_state jsonb NOT NULL DEFAULT '{}'::jsonb, lock_token uuid, locked_until timestamptz);
GRANT ALL ON public.mail_sync_state TO service_role;
ALTER TABLE public.mail_sync_state ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.claim_mail_sync(_connection_id uuid,_token uuid) RETURNS SETOF public.mail_sync_state LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
INSERT INTO public.mail_sync_state(connection_id) VALUES(_connection_id) ON CONFLICT DO NOTHING;
RETURN QUERY UPDATE public.mail_sync_state SET lock_token=_token,locked_until=now()+interval '3 minutes' WHERE connection_id=_connection_id AND (locked_until IS NULL OR locked_until<now()) RETURNING *;
END $$;
REVOKE ALL ON FUNCTION public.claim_mail_sync(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_mail_sync(uuid,uuid) TO service_role;
CREATE INDEX IF NOT EXISTS emails_snooze_due_idx ON public.emails(snoozed_until) WHERE folder='snoozed' AND snoozed_until IS NOT NULL;
CREATE INDEX IF NOT EXISTS emails_follow_up_due_idx ON public.emails(follow_up_at) WHERE folder='sent' AND send_status='sent' AND follow_up_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS emails_spam_move_pending_idx ON public.emails(connection_id,spam_move_pending) WHERE spam_move_pending;
CREATE INDEX IF NOT EXISTS emails_classified_daily_idx ON public.emails(user_id,ai_classified_at) WHERE ai_classified_at IS NOT NULL;
CREATE OR REPLACE FUNCTION public.process_mail_reminders() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT EXISTS(SELECT 1 FROM public.emails WHERE folder='snoozed' AND snoozed_until<=now()) AND NOT EXISTS(SELECT 1 FROM public.emails WHERE folder='sent' AND send_status='sent' AND follow_up_at<=now()) THEN RETURN; END IF;
IF NOT pg_try_advisory_xact_lock(hashtext('servio-mail-reminders')) THEN RETURN; END IF;
WITH due AS (SELECT id FROM public.emails WHERE folder='snoozed' AND snoozed_until<=now() ORDER BY snoozed_until LIMIT 500 FOR UPDATE SKIP LOCKED)
UPDATE public.emails e SET folder='inbox',snoozed_until=NULL,is_read=false,inbox_returned_at=now(),labels=CASE WHEN 'SNOOZED'=ANY(coalesce(e.labels,'{}')) THEN e.labels ELSE array_append(coalesce(e.labels,'{}'),'SNOOZED') END FROM due WHERE e.id=due.id;
WITH due AS (SELECT s.id,EXISTS(SELECT 1 FROM public.emails r WHERE r.user_id=s.user_id AND r.connection_id=s.connection_id AND public.mail_reply_matches(s,r)) AS answered FROM public.emails s WHERE s.folder='sent' AND s.send_status='sent' AND s.follow_up_at<=now() ORDER BY s.follow_up_at LIMIT 500 FOR UPDATE OF s SKIP LOCKED)
UPDATE public.emails e SET folder=CASE WHEN due.answered THEN 'sent' ELSE 'inbox' END,is_read=CASE WHEN due.answered THEN e.is_read ELSE false END,follow_up_pending=NOT due.answered,follow_up_at=NULL,inbox_returned_at=CASE WHEN due.answered THEN NULL ELSE now() END FROM due WHERE e.id=due.id;
END $$;
DROP FUNCTION public.get_pending_mail_classification(integer,uuid);
CREATE FUNCTION public.get_pending_mail_classification(_limit integer DEFAULT 25,_user_id uuid DEFAULT NULL) RETURNS TABLE(id uuid,user_id uuid,from_email text,from_name text,subject text,snippet text,body_text text,list_unsubscribe text,labels text[],folder text,send_status text,received_at timestamptz,ai_classified_at timestamptz) LANGUAGE sql STABLE SET search_path=public AS $$
SELECT e.id,e.user_id,e.from_email,e.from_name,e.subject,e.snippet,left(e.body_text,2000),e.list_unsubscribe,e.labels,e.folder,e.send_status,e.received_at,e.ai_classified_at FROM public.emails e WHERE e.ai_classified_at IS NULL AND e.folder NOT IN ('sent','drafts','scheduled') AND e.send_status IS DISTINCT FROM 'sent' AND (_user_id IS NULL OR e.user_id=_user_id)
AND NOT EXISTS(SELECT 1 FROM public.email_connections c WHERE c.user_id=e.user_id AND lower(trim(c.email_address))=lower(trim(e.from_email)))
AND (SELECT count(*) FROM public.emails d WHERE d.user_id=e.user_id AND d.ai_classified_at>=date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')<500
ORDER BY e.received_at DESC,e.id LIMIT greatest(0,least(coalesce(_limit,25),25)); $$;
REVOKE ALL ON FUNCTION public.get_pending_mail_classification(integer,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_pending_mail_classification(integer,uuid) TO service_role;
DO $$ DECLARE j record; BEGIN
FOR j IN SELECT jobid FROM cron.job WHERE command ILIKE '%process_mail_reminders%' AND jobname<>'mail-reminders-5min' LOOP PERFORM cron.unschedule(j.jobid); END LOOP;
END $$;
SELECT cron.schedule('cleanup-cron-history-daily','34 2 * * *',$$DELETE FROM cron.job_run_details WHERE start_time < now()-interval '7 days';$$);
DELETE FROM cron.job_run_details WHERE start_time < now()-interval '7 days';