import {assertEquals} from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {classifyPendingEmails,isNewsletter} from '../_shared/classify.ts';

function classificationStore(alreadyToday=0) {
  const classified:string[]=[];const limits:number[]=[];
  const rows=Array.from({length:30},(_,i)=>({id:`incoming-${i}`,user_id:'owner',from_email:'newsletter@example.nl',body_text:'unsubscribe'}));
  const db={
    async rpc(name:string,args:Record<string,unknown>){
      if(name==='acquire_ai_job_lock')return {data:true};
      limits.push(Number(args._limit));return {data:rows,error:null};
    },
    from(table:string){
      let updated=false,id='';
      const q={select(){return q;},eq(column:string,value:string){if(column==='id')id=value;return q;},gte(){return q;},is(){return q;},not(){return q;},update(){updated=true;return q;},then(resolve:(v:unknown)=>unknown){
        if(table==='emails'&&updated)classified.push(id);
        return Promise.resolve({data:updated?[{id}]:null,count:alreadyToday,error:null}).then(resolve);
      }};return q;
    },
  };
  return {db,classified,limits};
}
Deno.test('backfill classifies at most 25 per run even if the selector returns more',async()=>{
 const store=classificationStore();
 const result=await classifyPendingEmails(store.db as unknown as Parameters<typeof classifyPendingEmails>[0]);
 assertEquals(result.classified,25);assertEquals(store.classified.length,25);assertEquals(store.limits,[25]);
});
Deno.test('classification daily cap of 500 prevents additional processing',async()=>{
 const store=classificationStore(500);
 const result=await classifyPendingEmails(store.db as unknown as Parameters<typeof classifyPendingEmails>[0]);
 assertEquals(result.classified,0);assertEquals(store.classified,[]);
});
Deno.test('compact classification recognises unsubscribe headers without HTML',()=>{
 assertEquals(isNewsletter({from_email:'business@example.nl',list_unsubscribe:'<https://example.nl/unsubscribe>',body_text:null}),true);
 assertEquals(isNewsletter({from_email:'business@example.nl',body_text:'An ordinary request'}),false);
});