import { assertEquals, assertRejects } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { acceptedOutlookDelivery, OUTLOOK_SENT_LOOKUP_TIMEOUT_MS, canRetryDelivery } from '../_shared/mail-send/delivery.ts';
import { mayDeliver } from '../_shared/mail-send/queue.ts';

Deno.test('Outlook acceptance records Sent before metadata; lookup failure cannot resend', async () => {
  const events: string[] = [];
  const row = { folder: 'scheduled', send_status: 'sending', send_at: '2026-12-01T22:09:00Z' };
  let deliveries = 0;
  const metadataSaved = await acceptedOutlookDelivery(
    async () => { deliveries++; events.push('202'); },
    async () => { Object.assign(row, { folder: 'sent', send_status: 'sent', send_at: null }); events.push('persist'); },
    async () => {
      assertEquals(row.folder, 'sent');
      assertEquals(row.send_status, 'sent');
      events.push('lookup');
      throw new Error('Graph unavailable');
    },
  );
  assertEquals(events, ['202', 'persist', 'lookup']);
  assertEquals(metadataSaved, false);
  assertEquals(deliveries, 1);
  assertEquals(canRetryDelivery(row), false);
  assertEquals(mayDeliver(row), false);
});

Deno.test('Outlook Sent lookup has a ten-second total deadline and leaves accepted mail sent', async () => {
  assertEquals(OUTLOOK_SENT_LOOKUP_TIMEOUT_MS, 10_000);
  let persisted = false;
  let signal: AbortSignal | undefined;
  const saved = await acceptedOutlookDelivery(
    async () => {},
    async () => { persisted = true; },
    receivedSignal => { signal = receivedSignal; return new Promise(() => {}); },
    5,
  );
  assertEquals(saved, false);
  assertEquals(persisted, true);
  assertEquals(signal?.aborted, true);
});

Deno.test('Outlook storage failure never repeats delivery and never starts metadata lookup', async () => {
  let deliveries = 0, lookups = 0;
  await assertRejects(() => acceptedOutlookDelivery(
    async () => { deliveries++; },
    async () => { throw new Error('storage failed'); },
    async () => { lookups++; },
  ), Error, 'storage failed');
  assertEquals(deliveries, 1);
  assertEquals(lookups, 0);
});

Deno.test('Outlook rejection does not persist success or query Sent', async () => {
  let writes = 0, lookups = 0;
  await assertRejects(() => acceptedOutlookDelivery(
    async () => { throw new Error('Graph refused'); },
    async () => { writes++; },
    async () => { lookups++; },
  ), Error, 'Graph refused');
  assertEquals(writes, 0);
  assertEquals(lookups, 0);
});

Deno.test('Outlook successful metadata lookup occurs once after acceptance', async () => {
  const events: string[] = [];
  assertEquals(await acceptedOutlookDelivery(
    async () => { events.push('send'); },
    async () => { events.push('persist'); },
    async signal => { assertEquals(signal.aborted, false); events.push('metadata'); },
  ), true);
  assertEquals(events, ['send', 'persist', 'metadata']);
});