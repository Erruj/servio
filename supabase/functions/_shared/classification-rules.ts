export function classificationEligible(mail: { folder?: string | null; from_email: string; send_status?: string | null }, ownAddresses: string[]) {
  const normalize = (value: string) => (value.match(/<([^>]+)>/)?.[1] || value).trim().toLowerCase();
  return !['sent', 'drafts', 'scheduled'].includes(mail.folder || 'inbox')
    && mail.send_status !== 'sent'
    && !ownAddresses.some(address => normalize(address) === normalize(mail.from_email));
}