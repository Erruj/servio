export const SENT_COPY_TIMEOUT_MS = 10_000;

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