import type { MailItem } from '@/types';
import { senderAddress, unsubscribeLinks } from '@/lib/mail-senders';

export type ServioAction = 'unsubscribe' | 'archive' | 'quote' | 'createCustomer' | 'document' | 'payment' | 'markPaid' | 'time' | 'customer';

export const clampMailListWidth = (width: number) => Math.max(260, Math.min(420, width));

export interface MailServioPresentation {
  own: boolean;
  restrictedSender: boolean;
  newsletter: boolean;
  quoteRequest: boolean;
  documentCandidate: boolean;
  paymentCandidate: boolean;
  canUnsubscribe: boolean;
}

const textOf = (mail: MailItem) => `${mail.subject || ''} ${mail.bodyText || mail.snippet || mail.body || ''}`.toLowerCase();
const ownSender = (mail: MailItem, ownAddresses: string[]) => {
  const sender = senderAddress(mail.fromEmail || mail.from);
  return !!sender && ownAddresses.some(address => senderAddress(address) === sender);
};

/** Alleen presentatie: bepaalt welke bestaande acties voor deze mail relevant zijn. */
export function getMailServioPresentation(mail: MailItem, ownAddresses: string[] = []): MailServioPresentation {
  const from = (mail.fromEmail || mail.from || '').toLowerCase();
  const local = from.match(/(?:<|^)([^@<\s]+)@/)?.[1] || '';
  const category = (mail.aiCategory || '').toLowerCase();
  const text = textOf(mail);
  const noReply = /^(?:no[._-]?reply|do[._-]?not[._-]?reply|notifications?|mailer-daemon)$/.test(local);
  const newsletter = category === 'nieuwsbrief' || category === 'newsletter' || !!unsubscribeLinks(mail.listUnsubscribe).https || !!unsubscribeLinks(mail.listUnsubscribe).mailto || /newsletter|nieuwsbrief|marketing|mailer|news/.test(local);
  const own = ownSender(mail, ownAddresses);
  const quoteRequest = /offerte|prijsaanvraag|prijsopgave|quote|quotation|request for proposal|estimate|angebot|devis|presupuesto/.test(`${category} ${text}`);
  const documentCandidate = category === 'factuur' || /factuur|invoice|receipt|kassabon|bonnetje|rechnung|facture|factura|€\s*\d|\d\s*€/.test(text) || !!mail.attachments?.some(a => /\.(?:pdf|png|jpe?g|webp)$/i.test(a.name));
  const paymentCandidate = /betalin|betaald|payment|paid|zahlung|bezahlt|paiement|payé|pago|pagado/.test(text);
  const restrictedSender = own || noReply || newsletter;
  return {
    own,
    restrictedSender,
    newsletter,
    quoteRequest: !restrictedSender && quoteRequest,
    documentCandidate,
    paymentCandidate: !restrictedSender && paymentCandidate,
    canUnsubscribe: !!(unsubscribeLinks(mail.listUnsubscribe).https || unsubscribeLinks(mail.listUnsubscribe).mailto),
  };
}

export function getDirectServioActions(
  presentation: MailServioPresentation,
  options: { hasCustomer: boolean; hasMatchingInvoice: boolean },
): ServioAction[] {
  const actions: ServioAction[] = [];
  if (presentation.newsletter) {
    if (presentation.canUnsubscribe) actions.push('unsubscribe');
    actions.push('archive');
    return actions.slice(0, 2);
  }
  if (options.hasMatchingInvoice) return ['markPaid'];
  if (presentation.quoteRequest) {
    actions.push('quote');
    if (!options.hasCustomer) actions.push('createCustomer');
    else actions.push('time');
  } else if (presentation.paymentCandidate) {
    actions.push('payment');
  } else if (presentation.documentCandidate) {
    actions.push('document');
  } else if (options.hasCustomer && !presentation.restrictedSender) {
    actions.push('time', 'customer');
  }
  return [...new Set(actions)].slice(0, 2);
}
