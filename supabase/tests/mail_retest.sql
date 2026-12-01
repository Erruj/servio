-- Read-only regression probes: null incoming status still cancels unanswered follow-ups.
SELECT public.mail_reply_matches(
  jsonb_populate_record(NULL::public.emails,'{"id":"00000000-0000-0000-0000-000000000001","user_id":"00000000-0000-0000-0000-000000000003","connection_id":"00000000-0000-0000-0000-000000000004","received_at":"2026-12-01T21:50:00Z","from_email":"info@getservio.co","to_emails":["klant@example.nl"],"thread_id":"thread-test"}'::jsonb),
  jsonb_populate_record(NULL::public.emails,'{"id":"00000000-0000-0000-0000-000000000002","user_id":"00000000-0000-0000-0000-000000000003","connection_id":"00000000-0000-0000-0000-000000000004","received_at":"2026-12-01T21:51:00Z","folder":"inbox","send_status":null,"from_email":"klant@example.nl","thread_id":"thread-test"}'::jsonb)
) AS null_status_reply_matches;
SELECT count(*) <= 25 AS backfill_max_25,
  bool_and(e.folder NOT IN ('sent','drafts','scheduled') AND e.send_status IS DISTINCT FROM 'sent'
    AND NOT EXISTS(SELECT 1 FROM public.email_connections c WHERE c.user_id=e.user_id AND lower(trim(c.email_address))=lower(trim(e.from_email)))) AS only_incoming_non_own
FROM public.get_pending_mail_classification(500,NULL) e;
SELECT count(*)=0 AS imported_incoming_not_draft FROM public.emails WHERE folder='inbox' AND send_status='draft' AND draft_data IS NULL AND external_id NOT LIKE 'servio-draft-%';