// @ts-ignore - tests run with Bun, matching the existing finance tests
import { describe, expect, test } from 'bun:test';
import { composeRecipients, composeSubject, canReplyAll, attachmentFits, compactSignature, compactSignatureInBody, MAX_ATTACHMENT_BYTES, DRAFT_SAVE_INTERVAL } from './mail-compose';
import type { MailItem } from '@/types';

const mail: MailItem = { id: 'm1', from: 'Klant', fromEmail: 'klant@example.nl', to: ['info@getservio.co', 'collega@example.nl'], cc: ['Info@Getservio.co', 'cc@example.nl', 'collega@example.nl'], subject: 'Re: Re: Offerte', body: 'Vraag', snippet: '', receivedAt: '2026-10-24T12:00:00Z', unread: false, labels: [] };
describe('mail composer rules', () => {
  test('reply addresses only the sender', () => expect(composeRecipients(mail, 'reply', ['info@getservio.co'])).toEqual({ to: ['klant@example.nl'], cc: [] }));
  test('reply all excludes own mailboxes and duplicate CC recipients', () => {
    expect(composeRecipients(mail, 'replyAll', ['info@getservio.co'])).toEqual({ to: ['klant@example.nl', 'collega@example.nl'], cc: ['cc@example.nl'] });
    expect(canReplyAll(mail, ['info@getservio.co'])).toBe(true);
    expect(canReplyAll({ ...mail, to: ['info@getservio.co'], cc: [] }, ['info@getservio.co'])).toBe(false);
  });
  test('forward has no recipients', () => expect(composeRecipients(mail, 'forward', [])).toEqual({ to: [], cc: [] }));
  test('subjects never duplicate prefixes', () => {
    expect(composeSubject(mail.subject, 'reply')).toBe('Re: Offerte');
    expect(composeSubject('Fwd: Re: Offerte', 'forward')).toBe('Fwd: Offerte');
  });
  test('attachments allow exactly 20 MB combined, not one byte more', () => {
    expect(MAX_ATTACHMENT_BYTES).toBe(20 * 1024 * 1024);
    expect(attachmentFits([{ size: 10 * 1024 * 1024 }], 10 * 1024 * 1024)).toBe(true);
    expect(attachmentFits([{ size: MAX_ATTACHMENT_BYTES }], 1)).toBe(false);
  });
  test('autosave interval is five seconds', () => expect(DRAFT_SAVE_INTERVAL).toBe(5000));
  test('self-addressed replies keep the original To instead of dropping own addresses',()=>{
    expect(composeRecipients({...mail,fromEmail:'INFO@getservio.co',to:['info@getservio.co'],cc:[]},'reply',['info@getservio.co'])).toEqual({to:['info@getservio.co'],cc:[]});
  });
  test('replying to own outgoing mail uses its original recipients',()=>{
    expect(composeRecipients({...mail,fromEmail:'info@getservio.co',to:['klant@example.nl'],cc:['cc@example.nl']},'replyAll',['info@getservio.co'])).toEqual({to:['klant@example.nl'],cc:['cc@example.nl']});
  });
  test('signature has adjacent lines without changing body paragraphs',()=>{
    const signature='Met vriendelijke groet,\r\n\r\nJurre\r\n\r\nServio';
    expect(compactSignature(signature)).toBe('Met vriendelijke groet,\nJurre\nServio');
    expect(compactSignatureInBody('Hallo,\n\nBedankt.\n\nMet vriendelijke groet,\n\nJurre\n\nServio',signature)).toBe('Hallo,\n\nBedankt.\n\nMet vriendelijke groet,\nJurre\nServio');
  });
});