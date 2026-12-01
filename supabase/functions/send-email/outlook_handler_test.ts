import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { deliverEmail } from '../_shared/mail-send/handler.ts';

const owner = '11111111-1111-4111-8111-111111111111';
const draftId = '22222222-2222-4222-8222-222222222222';
const connectionId = '33333333-3333-4333-8333-333333333333';
const originalId = '44444444-4444-4444-8444-444444444444';
type Mode = 'new' | 'reply' | 'replyAll' | 'forward';

async function exercise(mode: Mode, options: { queued?: boolean; lookupFailure?: boolean; noMatch?: boolean; storageFailures?: number; refusal?: boolean } = {}) {
  const oldFetch = globalThis.fetch;
  const names = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_ANON_KEY'];
  const oldEnv = names.map(name => Deno.env.get(name));
  Deno.env.set(names[0], 'https://outlook-handler-test.invalid');
  Deno.env.set(names[1], 'synthetic-service-key');
  Deno.env.set(names[2], 'synthetic-anon-key');
  const row: Record<string, any> = { id: draftId, user_id: owner, connection_id: connectionId, folder: options.queued ? 'scheduled' : 'drafts', send_status: options.queued ? 'queued' : 'draft', smtp_accepted_at: null, received_at: '2026-12-01T00:00:00Z', send_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' };
  const connection = { id: connectionId, user_id: owner, provider: 'outlook', email_address: 'sender@example.nl', is_active: true, access_token: 'synthetic-graph-token', token_expires_at: '2099-01-01T00:00:00Z' };
  const original = { id: originalId, user_id: owner, connection_id: connectionId, external_id: 'graph-original-id', folder: 'inbox', message_id: '<original@example.nl>', reference_ids: ['<root@example.nl>'], thread_id: 'graph-thread' };
  let posts = 0, lookups = 0, storageAttempts = 0;
  const events: string[] = [];
  const responseJson = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = init?.method || 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    if (url.host === 'graph.microsoft.com') {
      if (method === 'POST') {
        posts++;
        assertEquals(row.send_status, 'sending');
        assertEquals(url.pathname, mode === 'new' ? '/v1.0/me/sendMail' : `/v1.0/me/messages/graph-original-id/${mode}`);
        assertEquals(body.message.toRecipients[0].emailAddress.address, 'customer@example.nl');
        assertEquals(body.message.ccRecipients[0].emailAddress.address, 'cc@example.nl');
        assertEquals(body.message.attachments[0].contentBytes, btoa('synthetic PDF'));
        events.push('Graph POST');
        return options.refusal ? responseJson({ error: { code: 'ErrorAccessDenied' } }, 403) : new Response(null, { status: 202 });
      }
      lookups++;
      assertEquals(row.folder, 'sent');
      assertEquals(row.send_status, 'sent');
      assertEquals(row.body_text, 'Test Outlook-verzending');
      assertEquals(row.send_payload, null);
      assertEquals(row.draft_data, null);
      assertEquals(row.send_at, null);
      assertEquals(row.attachment_metadata[0].name, 'test.pdf');
      events.push('Sent GET');
      if (options.lookupFailure) return responseJson({ error: { code: 'ServiceUnavailable' } }, 503);
      return responseJson({ value: options.noMatch ? [] : [{ id: 'graph-sent-id', internetMessageId: '<actual@example.nl>', conversationId: 'graph-thread', subject: 'Testonderwerp', toRecipients: [{ emailAddress: { address: 'customer@example.nl' } }], sentDateTime: new Date().toISOString() }] });
    }
    assertEquals(url.host, 'outlook-handler-test.invalid');
    if (url.pathname === '/auth/v1/user') return responseJson({ id: owner, email: 'sender@example.nl' });
    if (url.pathname === '/rest/v1/rpc/consume_usage') return responseJson(true);
    const objectResponse = new Headers(init?.headers).get('Accept')?.includes('object+json');
    const rows = (values: any[]) => responseJson(objectResponse ? values[0] : values);
    if (url.pathname === '/rest/v1/user_settings') return rows([{ subscription_status: 'active', subscription_tier: 'pro' }]);
    if (url.pathname === '/rest/v1/email_connections') return rows([connection]);
    assertEquals(url.pathname, '/rest/v1/emails');
    assertEquals(url.searchParams.get('user_id'), `eq.${owner}`);
    if (method === 'GET') return rows([url.searchParams.get('id') === `eq.${originalId}` ? original : { ...row }]);
    assertEquals(method, 'PATCH');
    assertEquals(url.searchParams.get('id'), `eq.${draftId}`);
    const status = url.searchParams.get('send_status');
    if (status?.startsWith('eq.') && row.send_status !== status.slice(3)) return rows([]);
    if (status?.startsWith('in.') && !status.slice(4, -1).split(',').includes(row.send_status)) return rows([]);
    if (body.folder === 'sent') {
      storageAttempts++;
      if (storageAttempts <= (options.storageFailures || 0)) return responseJson({ code: 'TEST_STORAGE', message: 'Synthetic storage failure' }, 503);
      events.push('persist Sent');
    }
    Object.assign(row, body);
    return rows([{ id: draftId }]);
  };
  try {
    const payload = { draftId, connection_id: connectionId, mode, ...(mode === 'new' ? {} : { originalId }), to: ['customer@example.nl'], cc: ['cc@example.nl'], subject: 'Testonderwerp', body: 'Test Outlook-verzending', attachments: [{ filename: 'test.pdf', mimeType: 'application/pdf', content: btoa('synthetic PDF') }] };
    const request = () => new Request('https://outlook-handler-test.invalid/functions/v1/send-email', { method: 'POST', headers: { Authorization: 'Bearer synthetic-session', 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const result = await deliverEmail(request(), options.queued ? owner : undefined, options.queued ? row.updated_at : undefined);
    const data = await result.json();
    assertEquals(posts, 1);
    if (options.refusal) {
      assertEquals(data.errorCode, 'reconnect');
      assertEquals(row.send_status, 'failed');
      assertEquals(lookups, 0);
      assertEquals(storageAttempts, 0);
      return;
    }
    assertEquals(result.status, 200);
    assertEquals(data.success, true);
    assertEquals(row.folder, 'sent');
    assertEquals(row.send_status, 'sent');
    assertEquals(row.subject, 'Testonderwerp');
    assertEquals(events[0], 'Graph POST');
    assertEquals(events[1], 'persist Sent');
    assertEquals(lookups, options.storageFailures === 3 ? 0 : 1);
    if (!options.lookupFailure && !options.noMatch && !options.storageFailures) assertEquals(row.message_id, '<actual@example.nl>');
    const settled = JSON.stringify(row);
    assertEquals((await (await deliverEmail(request())).json()).success, true);
    assertEquals(posts, 1);
    assertEquals(JSON.stringify(row), settled);
  } finally {
    globalThis.fetch = oldFetch;
    names.forEach((name, index) => { const previous = oldEnv[index]; if (previous === undefined) Deno.env.delete(name); else Deno.env.set(name, previous); });
  }
}

for (const mode of ['new', 'reply', 'replyAll', 'forward'] as const) {
  Deno.test(`Outlook ${mode}: complete Sent row before lookup and duplicate request sends nothing`, () => exercise(mode));
}
Deno.test('queued Outlook delivery persists acceptance before a failed Sent lookup', () => exercise('new', { queued: true, lookupFailure: true }));
Deno.test('Outlook Sent not yet indexed stays sent without retry', () => exercise('reply', { noMatch: true }));
Deno.test('Outlook acceptance retries storage only and skips lookup until durable', () => exercise('new', { storageFailures: 3 }));
Deno.test('Outlook explicit refusal keeps failed draft without recording success', () => exercise('new', { refusal: true }));