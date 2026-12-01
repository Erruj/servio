-- lovable-cron-fallback-reviewed: existing wake-on-enqueue queue job, armed only while queued or stuck sending rows exist, unschedules after drain
CREATE OR REPLACE FUNCTION public.refresh_mail_send_job()
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$ DECLARE cfg public.mail_send_queue_config; command text; j bigint; BEGIN
PERFORM pg_advisory_xact_lock(68124006);
SELECT * INTO cfg FROM public.mail_send_queue_config WHERE singleton=true;
IF NOT FOUND THEN RETURN; END IF;
SELECT jobid INTO j FROM cron.job WHERE jobname='scheduled-mail-delivery';
IF EXISTS(SELECT 1 FROM public.emails WHERE (folder='scheduled' AND send_status='queued' AND send_at IS NOT NULL) OR send_status='sending') THEN
IF j IS NULL THEN
command=format('SELECT net.http_post(url := %L, headers := jsonb_build_object(''Content-Type'',''application/json'',''apikey'',%L,''x-cron-secret'',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name=''CRON_SECRET'' LIMIT 1)), body := ''{}''::jsonb, timeout_milliseconds := 60000);',cfg.callback_url,cfg.apikey);
PERFORM cron.schedule('scheduled-mail-delivery','* * * * *',command);
END IF;
ELSIF j IS NOT NULL THEN PERFORM cron.unschedule(j); END IF; END $function$;