-- lovable-cron-fallback-reviewed: user requested ten-minute reconciliation of old unclassified mail; wake on mail insert and unschedule after pending queue drains
CREATE OR REPLACE FUNCTION public.refresh_mail_classification_job() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cfg public.mail_send_queue_config; j bigint; command text;
BEGIN
PERFORM pg_advisory_xact_lock(68124901);
SELECT * INTO cfg FROM public.mail_send_queue_config WHERE singleton=true;
IF NOT FOUND THEN RETURN; END IF;
SELECT jobid INTO j FROM cron.job WHERE jobname='classify-mail-backfill';
IF EXISTS(SELECT 1 FROM public.emails e WHERE e.ai_classified_at IS NULL AND e.folder NOT IN ('sent','drafts','scheduled') AND e.send_status IS DISTINCT FROM 'sent' AND NOT EXISTS(SELECT 1 FROM public.email_connections c WHERE c.user_id=e.user_id AND lower(trim(c.email_address))=lower(trim(e.from_email)))) THEN
IF j IS NULL THEN
command:=format('SELECT net.http_post(url := %L, headers := jsonb_build_object(''Content-Type'',''application/json'',''apikey'',%L,''x-cron-secret'',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name=''CRON_SECRET'' LIMIT 1)), body := ''{"classify_only":true}''::jsonb, timeout_milliseconds := 60000); SELECT public.refresh_mail_classification_job();',regexp_replace(cfg.callback_url,'/scheduled-mail$','/sync-emails'),cfg.apikey);
PERFORM cron.schedule('classify-mail-backfill','*/10 * * * *',command);
END IF;
ELSIF j IS NOT NULL THEN PERFORM cron.unschedule(j); END IF;
END; $$;
REVOKE ALL ON FUNCTION public.refresh_mail_classification_job() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_mail_classification_job() TO service_role;
CREATE OR REPLACE FUNCTION public.wake_mail_classification() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN PERFORM public.refresh_mail_classification_job(); RETURN NULL; END; $$;
REVOKE ALL ON FUNCTION public.wake_mail_classification() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER wake_mail_classification_after_insert AFTER INSERT ON public.emails FOR EACH STATEMENT EXECUTE FUNCTION public.wake_mail_classification();
CREATE TRIGGER refresh_mail_classification_after_update AFTER UPDATE OF ai_classified_at,folder ON public.emails FOR EACH STATEMENT EXECUTE FUNCTION public.wake_mail_classification();