import {assertEquals} from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {mayDeliver,undoOpen} from '../_shared/mail-send/queue.ts';
import {acceptedSmtpDelivery,staleDeliveryState,canRetryDelivery,SENT_COPY_TIMEOUT_MS} from '../_shared/mail-send/delivery.ts';
import {classificationEligible} from '../_shared/classification-rules.ts';
Deno.test('undo within eight seconds prevents delivery after restoring draft',()=>{
 const until=new Date(8000).toISOString();assertEquals(undoOpen(until,7999),true);assertEquals(undoOpen(until,8000),false);
 assertEquals(mayDeliver({folder:'drafts',send_status:'draft',send_at:null},9000),false);
});
Deno.test('scheduled mail is due on its minute, never before',()=>{
 const row={folder:'scheduled',send_status:'queued',send_at:'2026-10-26T08:00:00Z'};
 assertEquals(mayDeliver(row,Date.parse('2026-10-26T07:59:59Z')),false);
 assertEquals(mayDeliver(row,Date.parse('2026-10-26T08:00:00Z')),true);
});
Deno.test('already claimed or uncertain mail cannot be delivered again',()=>{
 for(const send_status of ['sending','uncertain','sent','failed'])assertEquals(mayDeliver({folder:'scheduled',send_status,send_at:new Date(0).toISOString()},9000),false);
});
Deno.test('SMTP acceptance commits Sent before IMAP copy; failed copy never sends twice',async()=>{
 let deliveries=0;const events:string[]=[];
 const row={folder:'scheduled',send_status:'sending',smtp_accepted_at:null as string|null};
 const warnings=await acceptedSmtpDelivery(async accept=>{deliveries++;events.push('250 OK');await accept();events.push('SMTP cleanup');return {rejected:[]};},async()=>{row.smtp_accepted_at='2026-12-01T21:50:00Z';row.send_status='sent';row.folder='sent';events.push('receipt');},async()=>{assertEquals(row.folder,'sent');assertEquals(row.send_status,'sent');events.push('APPEND');throw new Error('TLS EOF');});
 assertEquals(events,['250 OK','receipt','SMTP cleanup','APPEND']);assertEquals(warnings,['sent_copy']);assertEquals(deliveries,1);assertEquals(canRetryDelivery(row),false);assertEquals(staleDeliveryState(row),'sent');
});
Deno.test('SMTP storage failure prevents APPEND, but cannot turn accepted mail into failed',async()=>{
 let copies=0,deliveries=0;const row={smtp_accepted_at:'2026-12-01T21:50:00Z',send_status:'sending',folder:'scheduled'};
 try {await acceptedSmtpDelivery(async accept=>{deliveries++;await accept();return {rejected:[]};},async()=>{throw new Error('database unavailable');},async()=>{copies++;});}catch{/* storage warning path */}
 assertEquals(deliveries,1);assertEquals(copies,0);assertEquals(staleDeliveryState(row),'sent');assertEquals(canRetryDelivery(row),false);
});
Deno.test('stale delivery without receipt is uncertain, never failed or automatically retryable',()=>{
 assertEquals(staleDeliveryState({smtp_accepted_at:null}),'uncertain');
 assertEquals(canRetryDelivery({folder:'drafts',send_status:'uncertain'}),false);
 assertEquals(canRetryDelivery({folder:'drafts',send_status:'failed',smtp_accepted_at:null}),true);
 assertEquals(canRetryDelivery({folder:'drafts',send_status:'failed',smtp_accepted_at:'2026-12-01T21:50:00Z'}),false);
});
Deno.test('accepted SMTP row cannot be delivered even with obsolete queued metadata',()=>{
 assertEquals(mayDeliver({folder:'scheduled',send_status:'queued',send_at:new Date(0).toISOString(),smtp_accepted_at:'2026-12-01T21:50:00Z'},9000),false);
 assertEquals(SENT_COPY_TIMEOUT_MS,10000);
});
Deno.test('classification excludes sent, drafts, scheduled and all own linked addresses',()=>{
 for(const folder of ['sent','drafts','scheduled'])assertEquals(classificationEligible({folder,from_email:'klant@example.nl'},['info@getservio.co']),false);
 assertEquals(classificationEligible({folder:'inbox',from_email:'Info@Getservio.co'},['info@getservio.co']),false);
 assertEquals(classificationEligible({folder:'inbox',from_email:'klant@example.nl',send_status:null},['info@getservio.co']),true);
});
