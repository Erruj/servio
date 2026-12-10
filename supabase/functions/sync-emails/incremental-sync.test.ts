import {expect,test} from 'bun:test';
import {fetchOutlookDelta,graphLink,imapFlags,processedUidCheckpoint} from './incremental-sync.ts';
const link=(token:string)=>`https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages/delta?$deltatoken=${token}`;
test('old Outlook mail fetches flags only and retains the delta link',async()=>{
 const urls:string[]=[];const request=(async(url:string)=>{urls.push(url);return Response.json({value:[{id:'old',isRead:true,flag:{flagStatus:'flagged'}}],'@odata.deltaLink':link('next')});}) as typeof fetch;
 const result=await fetchOutlookDelta('test',{outlookLink:link('old')},new Set(['old']),200,request);
 expect(urls).toEqual([link('old')]);expect(result.messages).toEqual([{external_id:'old',is_read:true,is_starred:true}]);expect(result.state.outlookLink).toBe(link('next'));
});
test('Outlook pagination stops at a whole page and resumes without losing mail',async()=>{
 const request=(async()=>Response.json({value:[{id:'a',isRead:false},{id:'b',isRead:false}],'@odata.nextLink':link('page2')})) as typeof fetch;
 const result=await fetchOutlookDelta('test',{},new Set(['a','b']),2,request);expect(result.state.outlookLink).toBe(link('page2'));expect(result.messages.length).toBe(2);
});
test('Outlook hydrates only new mail and preserves threading/attachment metadata',async()=>{
 const request=(async(url:string)=>url.includes('/me/messages/')?Response.json({id:'new',from:{emailAddress:{address:'a@example.nl'}},conversationId:'thread',internetMessageId:'<message>',hasAttachments:true,body:{contentType:'html',content:'body'}}):Response.json({value:[{id:'new'},{id:'old','@removed':{reason:'deleted'}}],'@odata.deltaLink':link('end')})) as typeof fetch;
 const r=await fetchOutlookDelta('test',{},new Set(['old']),200,request);expect(r.messages.length).toBe(1);expect(r.messages[0]).toMatchObject({thread_id:'thread',message_id:'<message>',has_attachments:true,body_html:'body'});
});
test('expired Outlook cursor restarts enumeration without deleting cached mail',async()=>{
 let calls=0;const request=(async()=>++calls===1?new Response('',{status:410}):Response.json({value:[],'@odata.deltaLink':link('reset')})) as typeof fetch;
 expect((await fetchOutlookDelta('test',{outlookLink:link('expired')},new Set(),200,request)).state.outlookLink).toBe(link('reset'));expect(calls).toBe(2);
});
test('Graph checkpoint refuses external hosts and credential URLs',()=>{
 expect(()=>graphLink('https://attacker.invalid/v1.0/me/mailFolders/inbox/messages/delta')).toThrow();expect(()=>graphLink('https://user:pass@graph.microsoft.com/v1.0/me/mailFolders/inbox/messages/delta')).toThrow();
});
test('Graph checkpoint accepts Microsoft OData delta-link notation and casing',()=>{
 const value="https://graph.microsoft.com/v1.0/me/mailfolders('inbox')/messages/delta?$skiptoken=opaque";
 expect(graphLink(value)).toBe(value);
 expect(graphLink("https://graph.microsoft.com/v1.0/users('owner')/mailFolders('folder')/messages/delta?$deltatoken=opaque")).toContain('graph.microsoft.com');
});
test('failed provider fetch yields no checkpoint to save',async()=>{
 const request=(async()=>new Response('failure',{status:503})) as typeof fetch;
 await expect(fetchOutlookDelta('test',{},new Set(),200,request)).rejects.toThrow();
});
test('UID checkpoint stops before unprocessed mail beyond the batch limit',()=>{
 expect(processedUidCheckpoint([4,7,10,11],new Set([4,7,11]),3)).toBe(7);
});
test('IMAP flags track read and star without any body or labels',()=>{
 expect(imapFlags('* 2 FETCH (UID 8 FLAGS (\\Seen \\Flagged))')).toEqual({is_read:true,is_starred:true});
});