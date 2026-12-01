ALTER TABLE public.emails ADD COLUMN IF NOT EXISTS smtp_accepted_at timestamptz;
ALTER TABLE public.emails ALTER COLUMN send_status DROP DEFAULT;
ALTER TABLE public.emails ALTER COLUMN send_status DROP NOT NULL;
CREATE OR REPLACE FUNCTION public.validate_email_send_state() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF TG_OP='DELETE' THEN IF auth.role()='authenticated' AND OLD.send_status IN ('sending','uncertain') THEN RAISE EXCEPTION 'Delivery already started'; END IF; RETURN OLD; END IF;
IF NEW.folder NOT IN ('inbox','archive','trash','spam','sent','drafts','scheduled','snoozed') THEN RAISE EXCEPTION 'Invalid mail folder'; END IF;
IF TG_OP='UPDATE' AND OLD.smtp_accepted_at IS NOT NULL THEN
IF NEW.smtp_accepted_at IS DISTINCT FROM OLD.smtp_accepted_at OR NEW.send_status IS DISTINCT FROM 'sent' OR NEW.folder IN ('drafts','scheduled') THEN RAISE EXCEPTION 'SMTP delivery already accepted'; END IF;
END IF;
IF NEW.smtp_accepted_at IS NOT NULL AND (NEW.send_status IS DISTINCT FROM 'sent' OR NEW.folder IN ('drafts','scheduled')) THEN RAISE EXCEPTION 'Accepted mail must remain sent'; END IF;
IF auth.role()='authenticated' THEN
IF TG_OP='UPDATE' THEN
IF NEW.smtp_accepted_at IS DISTINCT FROM OLD.smtp_accepted_at THEN RAISE EXCEPTION 'Use the secure send endpoint'; END IF;
IF OLD.send_status IN ('sending','uncertain') OR OLD.folder='scheduled' THEN RAISE EXCEPTION 'Use the secure send endpoint'; END IF;
IF NEW.send_at IS DISTINCT FROM OLD.send_at OR NEW.undo_until IS DISTINCT FROM OLD.undo_until OR NEW.send_payload IS DISTINCT FROM OLD.send_payload OR NEW.send_error IS DISTINCT FROM OLD.send_error OR NEW.send_status IS DISTINCT FROM OLD.send_status THEN RAISE EXCEPTION 'Use the secure send endpoint'; END IF;
ELSE
IF NEW.smtp_accepted_at IS NOT NULL OR NEW.send_at IS NOT NULL OR NEW.undo_until IS NOT NULL OR NEW.send_payload IS NOT NULL OR (NEW.send_status IS NOT NULL AND NEW.send_status NOT IN ('draft','failed')) THEN RAISE EXCEPTION 'Use the secure send endpoint'; END IF;
END IF;
IF NEW.folder='scheduled' THEN RAISE EXCEPTION 'Use the secure send endpoint'; END IF;
END IF; RETURN NEW; END $$;
UPDATE public.emails SET send_status=NULL WHERE folder IN ('inbox','archive','trash','spam','snoozed') AND send_status='draft' AND draft_data IS NULL AND send_payload IS NULL AND smtp_accepted_at IS NULL AND external_id NOT LIKE 'servio-draft-%';
CREATE OR REPLACE FUNCTION public.mail_reply_matches(s public.emails,r public.emails) RETURNS boolean LANGUAGE sql STABLE SET search_path=public AS $$ SELECT r.id<>s.id AND r.user_id=s.user_id AND r.connection_id=s.connection_id AND r.received_at>s.received_at AND r.folder NOT IN ('sent','drafts','scheduled') AND r.send_status IS DISTINCT FROM 'sent' AND lower(r.from_email)<>lower(s.from_email) AND lower(r.from_email) IN (SELECT lower(a) FROM unnest(coalesce(s.to_emails,'{}')||coalesce(s.cc_emails,'{}')) a) AND ((s.thread_id IS NOT NULL AND r.thread_id=s.thread_id) OR (s.message_id IS NOT NULL AND trim(both '<>' from s.message_id) IN (SELECT trim(both '<>' from a) FROM unnest(coalesce(r.reference_ids,'{}')) a)) OR (s.message_id IS NOT NULL AND trim(both '<>' from s.message_id)=trim(both '<>' from r.thread_id))); $$;
CREATE OR REPLACE FUNCTION public.cancel_answered_follow_ups() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NEW.folder NOT IN ('sent','drafts','scheduled') AND NEW.send_status IS DISTINCT FROM 'sent' THEN
UPDATE public.emails s SET follow_up_at=NULL,follow_up_pending=false,folder=CASE WHEN s.follow_up_pending AND s.folder='inbox' THEN 'sent' ELSE s.folder END,inbox_returned_at=CASE WHEN s.follow_up_pending THEN NULL ELSE s.inbox_returned_at END WHERE s.user_id=NEW.user_id AND s.connection_id=NEW.connection_id AND (s.follow_up_at IS NOT NULL OR s.follow_up_pending) AND public.mail_reply_matches(s,NEW);
END IF; RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.get_mail_folder_counts(_connection_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $$ SELECT CASE WHEN auth.uid() IS NULL THEN NULL ELSE jsonb_build_object('inbox',count(*) FILTER(WHERE folder='inbox' AND NOT coalesce(is_read,false)),'inbox_total',count(*) FILTER(WHERE folder='inbox'),'starred',count(*) FILTER(WHERE is_starred AND folder NOT IN ('trash','spam','drafts','scheduled','snoozed')),'drafts',count(*) FILTER(WHERE folder='drafts'),'scheduled',count(*) FILTER(WHERE folder='scheduled'),'snoozed',count(*) FILTER(WHERE folder='snoozed'),'sent',count(*) FILTER(WHERE folder='sent'),'archive',count(*) FILTER(WHERE folder='archive'),'spam',count(*) FILTER(WHERE folder='spam'),'trash',count(*) FILTER(WHERE folder='trash')) END FROM public.emails WHERE user_id=auth.uid() AND (_connection_id IS NULL OR connection_id=_connection_id); $$;
CREATE OR REPLACE FUNCTION public.get_pending_mail_classification(_limit integer DEFAULT 25,_user_id uuid DEFAULT NULL) RETURNS SETOF public.emails LANGUAGE sql STABLE SET search_path=public AS $$
SELECT e.* FROM public.emails e WHERE e.ai_classified_at IS NULL AND e.folder NOT IN ('sent','drafts','scheduled') AND e.send_status IS DISTINCT FROM 'sent' AND (_user_id IS NULL OR e.user_id=_user_id)
AND NOT EXISTS(SELECT 1 FROM public.email_connections c WHERE c.user_id=e.user_id AND lower(trim(c.email_address))=lower(trim(e.from_email)))
AND (SELECT count(*) FROM public.emails d WHERE d.user_id=e.user_id AND d.ai_classified_at>=date_trunc('day',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')<500
ORDER BY e.received_at DESC,e.id LIMIT greatest(0,least(coalesce(_limit,25),25)); $$;
REVOKE ALL ON FUNCTION public.get_pending_mail_classification(integer,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_pending_mail_classification(integer,uuid) TO service_role;