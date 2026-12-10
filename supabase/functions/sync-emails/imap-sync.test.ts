import {expect,test} from 'bun:test';
import {scanImap,type ImapCommand} from './imap-sync.ts';
const bytes=(s:string)=>new TextEncoder().encode(s);
function server(options:{validity?:string;condstore?:boolean;uids?:number[];headers?:Record<string,string>;flags?:string[]}={}) {
 const calls:string[]=[];
 const command:ImapCommand=async cmd=>{
  calls.push(cmd);let lines:string[]=[];const literals=new Map<number,Uint8Array>();
  if(cmd==='CAPABILITY')lines=[options.condstore?'* CAPABILITY IMAP4rev1 CONDSTORE':'* CAPABILITY IMAP4rev1'];
  else if(cmd.startsWith('SELECT'))lines=[`* OK [UIDVALIDITY ${options.validity||'1'}]`,`* OK [HIGHESTMODSEQ 20]`];
  else if(cmd.startsWith('UID SEARCH'))lines=[`* SEARCH ${(options.uids||[]).join(' ')}`];
  else if(cmd.includes('HEADER.FIELDS'))for(const [uid,id] of Object.entries(options.headers||{})) {literals.set(lines.length,bytes(`Message-ID: <${id}>\r\n`));lines.push(`* 1 FETCH (UID ${uid} FLAGS (\\Seen) BODY[HEADER.FIELDS (MESSAGE-ID)] {40}`);lines.push(')');}
  else if(cmd.includes('BODY.PEEK[]')) for(const uid of cmd.split(' ')[2].split(',')){literals.set(lines.length,bytes(uid));lines.push(`* 1 FETCH (UID ${uid} FLAGS () BODY[] {1}`);lines.push(')');}
  else lines=options.flags||[];
  return {tag:'T',lines:[...lines,'T OK done'],literals};
 };
 return {calls,command};
}
const parser=(_meta:string,body:Uint8Array)=>({external_id:`new-${new TextDecoder().decode(body)}`,from_email:'a@example.nl'});
test('legacy IMAP bootstrap maps headers without downloading cached bodies',async()=>{
 const s=server({uids:[1,2],headers:{1:'old1',2:'old2'}});
 const r=await scanImap(s.command,{},new Set(['old1','old2']),20,parser);
 expect(s.calls.some(c=>c.includes('BODY.PEEK[]'))).toBe(false);expect(r.state.lastUid).toBe(2);expect(r.messages.length).toBe(2);
});
test('CONDSTORE uses CHANGEDSINCE for flags and filters the UID n:* edge case',async()=>{
 const s=server({condstore:true,uids:[2],flags:['* 1 FETCH (UID 2 FLAGS (\\Flagged))']});
 const r=await scanImap(s.command,{uidValidity:'1',lastUid:2,modseq:'10',uidMap:{2:'old'}},new Set(['old']),200,parser);
 expect(s.calls).toContain('UID FETCH 1:* (UID FLAGS) (CHANGEDSINCE 10)');expect(s.calls).toContain('UID SEARCH UID 3:*');
 expect(r.messages).toEqual([{external_id:'old',is_read:false,is_starred:true}]);expect(r.state.lastUid).toBe(2);
});
test('server without CONDSTORE fetches FLAGS only for older messages',async()=>{
 const s=server();await scanImap(s.command,{uidValidity:'1',lastUid:5,modseq:'10',uidMap:{5:'old'}},new Set(['old']),200,parser);
 expect(s.calls).toContain('UID FETCH 1:* (UID FLAGS)');expect(s.calls.some(c=>c.includes('CHANGEDSINCE')||c.includes('BODY.PEEK[]'))).toBe(false);
});
test('UIDVALIDITY change rebuilds the map without using old UID identities',async()=>{
 const s=server({validity:'2',uids:[1],headers:{1:'other'}});
 const r=await scanImap(s.command,{uidValidity:'1',lastUid:100,uidMap:{1:'old'}},new Set(['old']),200,parser);
 expect(r.state.uidValidity).toBe('2');expect(s.calls).toContain('UID SEARCH ALL');expect(r.messages[0].external_id).toBe('new-1');
});
test('IMAP new bodies are bounded and the next run resumes at the first unprocessed UID',async()=>{
 const s=server({uids:[6,7,8]});const r=await scanImap(s.command,{uidValidity:'1',lastUid:5,uidMap:{5:'old'}},new Set(['old']),2,parser);
 expect(r.state.lastUid).toBe(7);expect(s.calls).toContain('UID FETCH 6,7 (UID FLAGS INTERNALDATE BODY.PEEK[])');expect(r.messages.length).toBe(2);
});
test('unparseable IMAP message does not advance the cursor',async()=>{
 const s=server({uids:[6]});const r=await scanImap(s.command,{uidValidity:'1',lastUid:5,uidMap:{5:'old'}},new Set(['old']),2,()=>null);
 expect(r.state.lastUid).toBe(5);
});