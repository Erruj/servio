// @ts-nocheck
import { describe, expect, test } from 'bun:test';
import type { MailItem } from '@/types';
import { clampMailListWidth, getDirectServioActions, getMailServioPresentation } from './mail-servio';

const mail = (patch: Partial<MailItem>): MailItem => ({
  id: '1', from: 'Klant <klant@example.com>', fromEmail: 'klant@example.com', to: ['info@getservio.co'],
  subject: 'Vraag', snippet: '', body: '', bodyText: '', receivedAt: '2026-12-02T10:00:00Z', unread: false, labels: [], ...patch,
});

describe('Servio-balk actierelevantie', () => {
  test('de maillijst blijft tussen 260 en 420 pixels bij slepen', () => {
    expect(clampMailListWidth(200)).toBe(260);
    expect(clampMailListWidth(300)).toBe(300);
    expect(clampMailListWidth(500)).toBe(420);
  });
  test('een nieuwsbrief toont uitschrijven en archiveren, nooit zakelijke acties', () => {
    const item = mail({ from: 'Resend <newsletter@resend.com>', fromEmail: 'newsletter@resend.com', aiCategory: 'Nieuwsbrief', listUnsubscribe: '<https://example.com/unsubscribe>' });
    const presentation = getMailServioPresentation(item);
    expect(getDirectServioActions(presentation, { hasCustomer: false, hasMatchingInvoice: false })).toEqual(['unsubscribe', 'archive']);
    expect(presentation.quoteRequest).toBe(false);
    expect(presentation.restrictedSender).toBe(true);
  });

  test('een noreply-aanvraag toont geen offerte, tijd of klantaanmaak', () => {
    const item = mail({ fromEmail: 'no-reply@example.com', subject: 'Offerte en prijsaanvraag' });
    const presentation = getMailServioPresentation(item);
    expect(presentation.quoteRequest).toBe(false);
    expect(getDirectServioActions(presentation, { hasCustomer: false, hasMatchingInvoice: false })).toEqual([]);
  });

  test('mail van de gebruiker zelf toont geen klantacties', () => {
    const item = mail({ fromEmail: 'info@getservio.co', subject: 'Offerte aanvraag' });
    const presentation = getMailServioPresentation(item, ['info@getservio.co']);
    expect(presentation.own).toBe(true);
    expect(getDirectServioActions(presentation, { hasCustomer: false, hasMatchingInvoice: false })).toEqual([]);
  });

  test('een offerteaanvraag zonder klant toont offerte en klantaanmaak direct', () => {
    const presentation = getMailServioPresentation(mail({ subject: 'Prijsaanvraag voor onderhoud', aiCategory: 'Offerte' }));
    expect(getDirectServioActions(presentation, { hasCustomer: false, hasMatchingInvoice: false })).toEqual(['quote', 'createCustomer']);
  });

  test('een bestaande klant toont tijd en klantkaart', () => {
    const presentation = getMailServioPresentation(mail({ subject: 'Planning volgende week' }));
    expect(getDirectServioActions(presentation, { hasCustomer: true, hasMatchingInvoice: false })).toEqual(['time', 'customer']);
  });

  test('een bijlage met bedrag krijgt een documentactie', () => {
    const presentation = getMailServioPresentation(mail({ subject: 'Factuur 2026-101', attachments: [{ name: 'factuur.pdf' }] }));
    expect(getDirectServioActions(presentation, { hasCustomer: true, hasMatchingInvoice: false })).toEqual(['document']);
  });

  test('een exacte betalingsmatch krijgt de betaaldactie en maximaal twee acties', () => {
    const presentation = getMailServioPresentation(mail({ subject: 'Betaling ontvangen € 1.250,00', bodyText: 'Betaling ontvangen', aiCategory: 'Factuur' }));
    expect(getDirectServioActions(presentation, { hasCustomer: true, hasMatchingInvoice: true })).toEqual(['markPaid']);
  });
});
