import { OUTLOOK_MESSAGE_FIELDS, parseOutlookMessage } from './message-state.ts';

export interface ImapState { uidValidity?:string; lastUid?:number; modseq?:string; uidMap?:Record<string,string> }
export interface ProviderState { imap?:ImapState; outlookLink?:string }
export function imapFlags(meta:string) {
  const flags=(meta.match(/FLAGS \(([^)]*)\)/i)?.[1] || '').split(/\s+/);
  return {is_read:flags.some(f=>f.toLowerCase()==='\\seen'),is_starred:flags.some(f=>f.toLowerCase()==='\\flagged')};
}
export function processedUidCheckpoint(candidates:number[],processed:Set<number>,previous=0) {
  let checkpoint=previous;
  for(const uid of [...candidates].sort((a,b)=>a-b)){if(!processed.has(uid))break;checkpoint=uid;}
  return checkpoint;
}
export function graphLink(value:string) {
  const url=new URL(value);
  // Graph returns both slash paths and OData paths (mailFolders('inbox')).
  const deltaPath=/^\/v1\.0\/(?:me|users(?:\/[^/]+|\('[^']+'\)))\/mailFolders(?:\/[^/]+|\('[^']+'\))\/messages\/delta$/i;
  if(url.origin!=='https://graph.microsoft.com'||!deltaPath.test(url.pathname)||url.username||url.password) throw new Error('Ongeldige Outlook-synchronisatiekoppeling.');
  return url.toString();
}
export async function fetchOutlookDelta(accessToken:string,state:ProviderState,known:Set<string>,limit=200,request:typeof fetch=fetch) {
  const initial='https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages/delta?$select=id,isRead,flag&$top=100';
  let url=state.outlookLink?graphLink(state.outlookLink):initial;
  const messages:Record<string,unknown>[]=[];let reset=false;let seen=0;let checkpoint=url;
  while(url && seen<limit) {
    const response=await request(url,{headers:{Authorization:`Bearer ${accessToken}`}});
    if(response.status===410&&!reset){url=initial;reset=true;continue;}
    if(!response.ok)throw new Error(`Outlook API error [${response.status}]: ${await response.text()}`);
    const data=await response.json();const rows=data.value || [];
    for(const row of rows) {
      if(row['@removed']||!row.id)continue;
      if(known.has(row.id)) {
        messages.push({external_id:row.id,...(typeof row.isRead==='boolean'?{is_read:row.isRead}:{}),...(row.flag?{is_starred:row.flag.flagStatus==='flagged'}:{})});
      } else {
        const full=await request(`https://graph.microsoft.com/v1.0/me/messages/${encodeURIComponent(row.id)}?$select=${OUTLOOK_MESSAGE_FIELDS}`,{headers:{Authorization:`Bearer ${accessToken}`}});
        if(full.status===404)continue; // Moved out while enumerating; no cached folders are reset.
        if(!full.ok)throw new Error(`Outlook API error [${full.status}]: ${await full.text()}`);
        messages.push(parseOutlookMessage(await full.json()));known.add(row.id);
      }
    }
    seen+=rows.length;
    const next=data['@odata.nextLink'];const delta=data['@odata.deltaLink'];
    if(!next&&!delta)throw new Error('Outlook gaf geen synchronisatievoortgang terug.');
    checkpoint=graphLink(next||delta);url=next?checkpoint:'';
  }
  return {messages,state:{...state,outlookLink:checkpoint}};
}