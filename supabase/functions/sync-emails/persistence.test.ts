import {describe,expect,test} from 'bun:test';
import {changedFlags,persistMessages,type StoredMailState} from './persistence.ts';

const stored = (i=0) => ({id:`id${i}`,external_id:`ext${i}`,is_read:false,is_starred:false,inbox_returned_at:null,body_html:'original',labels:['Own'],folder:'archive'});
function store(rows=Array.from({length:5},(_,i)=>stored(i))) {
  const updates:Record<string,unknown>[]=[];let onUpdate:(()=>void)|undefined;
  const db={from(table:string){let operation='read',patch:Record<string,unknown>={},insert:Record<string,unknown>[]=[],fields='';const filters:((r:Record<string,unknown>)=>boolean)[]=[];
    const q={select(s:string){fields=s;return q;},eq(k:string,v:unknown){if(k!=='connection_id'&&k!=='user_id')filters.push(r=>r[k]===v);return q;},is(k:string,v:unknown){filters.push(r=>r[k]===v);return q;},in(k:string,v:unknown[]){filters.push(r=>v.includes(r[k]));return q;},update(p:Record<string,unknown>){operation='update';patch=p;return q;},upsert(p:Record<string,unknown>[],options:{ignoreDuplicates:boolean}){expect(options.ignoreDuplicates).toBe(true);operation='insert';insert=p;return q;},then(resolve:(r:unknown)=>unknown){
      if(table==='blocked_senders')return Promise.resolve({data:[],error:null}).then(resolve);
      if(operation==='update'){onUpdate?.();updates.push(patch);}
      let matched=rows.filter(r=>filters.every(f=>f(r)));
      if(operation==='update')matched.forEach(r=>Object.assign(r,patch));
      if(operation==='insert'){const newRows=insert.filter(r=>!rows.some(old=>old.external_id===r.external_id));matched=newRows as typeof rows;rows.push(...matched);}
      return Promise.resolve({data:matched.map(r=>fields==='id'?{id:r.id}:{...r}),error:null}).then(resolve);
    }};return q;}};
  return {db:db as unknown as Parameters<typeof persistMessages>[0],rows,updates,race(fn:()=>void){onUpdate=fn;}};
}
describe('minimal mail sync writes',()=>{
 test('unchanged provider state causes zero mail updates',async()=>{
  const s=store();const result=await persistMessages(s.db,{id:'connection',user_id:'owner'},s.rows.map(r=>({...r,body_html:'changed',subject:'changed'})));
  expect(result.updatedCount).toBe(0);expect(s.updates).toEqual([]);expect(s.rows[0].body_html).toBe('original');
 });
 test('five equal read changes use one grouped update without content or folders',async()=>{
  const s=store();const result=await persistMessages(s.db,{id:'connection',user_id:'owner'},s.rows.map(r=>({...r,is_read:true,body_html:'changed',labels:[],folder:'inbox'})));
  expect(result.updatedCount).toBe(5);expect(s.updates).toEqual([{is_read:true}]);expect(s.rows.every(r=>r.body_html==='original'&&r.folder==='archive'&&r.labels[0]==='Own')).toBe(true);
 });
 test('star removal persists only the star column',()=>{
  expect(changedFlags({is_read:false,is_starred:false},{...stored(),is_starred:true})).toEqual({is_starred:false});
 });
 test('returned reminder stays unread',()=>{
  expect(changedFlags({is_read:true,is_starred:false},{...stored(),inbox_returned_at:'date'})).toEqual({});
 });
 test('a user action racing the sync snapshot wins',async()=>{
  const s=store([stored()]);s.race(()=>{s.rows[0].is_read=true;});
  const result=await persistMessages(s.db,{id:'connection',user_id:'owner'},[{external_id:'ext0',is_read:true}]);
  expect(result.updatedCount).toBe(0);expect(s.rows[0].is_read).toBe(true);
 });
 test('new mail is inserted once; replay is a no-op',async()=>{
  const s=store([]);const mail={external_id:'new',from_email:'sender@example.nl',is_read:false,is_starred:false,body_html:'content'};
  expect((await persistMessages(s.db,{id:'connection',user_id:'owner'},[mail])).insertedCount).toBe(1);
  expect((await persistMessages(s.db,{id:'connection',user_id:'owner'},[mail])).insertedCount).toBe(0);expect(s.rows.length).toBe(1);
 });
});