export const SENT_COPY_TIMEOUT_MS = 10_000;
export const OUTLOOK_SENT_LOOKUP_TIMEOUT_MS = 10_000;

/** Graph acceptance is final; Sent metadata is optional and cannot delay recording it. */
export async function acceptedOutlookDelivery(
  send: () => Promise<void>,
  recordAccepted: () => Promise<void>,
  lookupSent: (signal: AbortSignal) => Promise<void>,
  timeoutMs = OUTLOOK_SENT_LOOKUP_TIMEOUT_MS,
) {
  await send();
  await recordAccepted();
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      lookupSent(controller.signal),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('Outlook Sent lookup timed out'));
        }, timeoutMs);
      }),
    ]);
    return true;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Acceptance is persisted before any best-effort mailbox copy or connection cleanup. */
export async function acceptedSmtpDelivery(
  send: (onAccepted: () => Promise<void>) => Promise<{ rejected: unknown[] }>,
  recordAccepted: () => Promise<void>,
  copySent: () => Promise<void>,
) {
  const warnings: string[] = [];
  const result = await send(recordAccepted);
  if (result.rejected.length) warnings.push('partial');
  try { await copySent(); } catch { warnings.push('sent_copy'); }
  return warnings;
}

export function staleDeliveryState(row: { smtp_accepted_at?: string | null }) {
  // A stopped worker is not evidence of a refused delivery. Never offer an automatic retry.
  return row.smtp_accepted_at ? 'sent' : 'uncertain';
}

export function canRetryDelivery(row: { smtp_accepted_at?: string | null; send_status?: string | null; folder?: string }) {
  return !row.smtp_accepted_at && ['draft', 'failed'].includes(row.send_status || '') && row.folder === 'drafts';
}