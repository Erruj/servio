import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { chunkIds, mailboxUpdate } from './message-state.ts';
import { newSenderMail } from './sender-rules.ts';

export interface StoredMailState {
  id: string; external_id: string; is_read: boolean | null; is_starred: boolean | null;
  inbox_returned_at: string | null;
}
export function changedFlags(message: Record<string, unknown>, existing: StoredMailState) {
  const patch = mailboxUpdate(message, !!existing.inbox_returned_at && !existing.is_read);
  return Object.fromEntries(Object.entries(patch).filter(([key, value]) => value !== existing[key as 'is_read' | 'is_starred']));
}
export async function persistMessages(db: SupabaseClient, connection: {id:string;user_id:string}, messages: Record<string, unknown>[]) {
  const unique = new Map(messages.filter(m => m.external_id).map(m => [String(m.external_id),m]));
  const existing = new Map<string,StoredMailState>();
  for (const ids of chunkIds([...unique.keys()])) {
    const {data,error} = await db.from('emails').select('id,external_id,is_read,is_starred,inbox_returned_at')
      .eq('connection_id',connection.id).eq('user_id',connection.user_id).in('external_id',ids);
    if(error) throw error;
    for(const row of data || []) existing.set(row.external_id,row);
  }
  const inserts = [...unique.values()].filter(m => !existing.has(String(m.external_id)) && typeof m.from_email === 'string');
  const insertedExternalIds: string[] = [];
  if(inserts.length) {
    const {data:blockedRows,error} = await db.from('blocked_senders').select('sender_email').eq('user_id',connection.user_id);
    if(error) throw error;
    const blocked = new Set<string>((blockedRows || []).map(r => r.sender_email));
    for(const batch of chunkIds(inserts,100)) {
      const records=batch.map(m=>newSenderMail({...m,user_id:connection.user_id,connection_id:connection.id},blocked));
      const {data,error} = await db.from('emails').upsert(records,{onConflict:'connection_id,external_id',ignoreDuplicates:true}).select('external_id');
      if(error) throw error;
      insertedExternalIds.push(...(data || []).map(r=>r.external_id));
    }
  }
  // Compare first, group equal changes and guard against an action racing this snapshot.
  const groups = new Map<string,{patch:Record<string,unknown>;before:StoredMailState;ids:string[]}>();
  for(const message of unique.values()) {
    const before=existing.get(String(message.external_id));if(!before)continue;
    const patch=changedFlags(message,before);if(!Object.keys(patch).length)continue;
    const key=JSON.stringify([patch,Object.hasOwn(patch,'is_read')?before.is_read:null,Object.hasOwn(patch,'is_starred')?before.is_starred:null,Object.hasOwn(patch,'is_read')?before.inbox_returned_at:null]);
    const group=groups.get(key)||{patch,before,ids:[]};group.ids.push(before.id);groups.set(key,group);
  }
  let updatedCount=0;
  for(const {patch,before,ids} of groups.values()) for(const batch of chunkIds(ids,100)) {
    let query=db.from('emails').update(patch).eq('connection_id',connection.id).eq('user_id',connection.user_id).in('id',batch);
    for(const field of ['is_read','is_starred'] as const) if(Object.hasOwn(patch,field)) query=before[field]===null?query.is(field,null):query.eq(field,before[field]);
    if(Object.hasOwn(patch,'is_read')) query=before.inbox_returned_at===null?query.is('inbox_returned_at',null):query.eq('inbox_returned_at',before.inbox_returned_at);
    const {data,error}=await query.select('id');if(error)throw error;updatedCount+=data?.length || 0;
  }
  return {insertedCount:insertedExternalIds.length,updatedCount,insertedExternalIds};
}