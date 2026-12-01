import { mayDeliver } from "./queue.ts";
import { acceptedSmtpDelivery, acceptedOutlookDelivery } from './delivery.ts';
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { Buffer } from "node:buffer";
import sanitizeHtml from "npm:sanitize-html@2";
import { consumeUsageOrReject } from "../usage.ts";
import { SendSchema, messageId, replyHeaders, assertAttachments, selectOriginals } from "./message.ts";
import { decryptPassword, originalImap, buildMime, sendSmtp, appendSent, mimeAttachments } from "./transport.ts";

class SendError extends Error {
  constructor(public code: string, public status = 400) { super(code); }
}
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {status,headers:{...corsHeaders,"Content-Type":"application/json"}});
const graphBase = "https://graph.microsoft.com/v1.0/me";
const graphRecipients = (list: string[]) => list.map(address=>({emailAddress:{address}}));
const safeHtml = (html: string) => sanitizeHtml(html, {allowedTags:['p','div','br','strong','b','em','i','u','ul','ol','li','a','blockquote'],allowedAttributes:{a:['href']},allowedSchemes:['http','https','mailto']});
const escapeHtml = (text:string) => text.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] || c)).replace(/\n/g,'<br>');

async function providerCall(url:string,token:string,method='GET',body?:unknown,signal?:AbortSignal) {
  const response = await fetch(url,{method,headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json",Prefer:'IdType="ImmutableId"'},body:body === undefined ? undefined : JSON.stringify(body),signal:signal || AbortSignal.timeout(30000)});
  if (!response.ok) {
    // Never expose tokens, recipient addresses or provider diagnostic bodies to the browser.
    const diagnostic = await response.text();
    const scopeFailure = /ErrorAccessDenied|insufficient.*scope|Authorization_RequestDenied/i.test(diagnostic);
    throw new SendError(response.status === 401 || response.status === 403 || scopeFailure ? 'reconnect' : response.status === 413 ? 'attachment_size' : response.status === 429 ? 'busy' : response.status === 404 ? 'original_missing' : 'provider',response.status);
  }
  return response.status === 202 || response.status === 204 ? {} : response.json();
}
export async function accessToken(db:any,connection:any) {
  if (connection.access_token && new Date(connection.token_expires_at).getTime() > Date.now()+60000) return connection.access_token;
  const microsoft = connection.provider === 'outlook';
  const client = Deno.env.get(microsoft ? 'MICROSOFT_CLIENT_ID':'GOOGLE_CLIENT_ID');
  const secret = Deno.env.get(microsoft ? 'MICROSOFT_CLIENT_SECRET':'GOOGLE_CLIENT_SECRET');
  if (!client || !secret || !connection.refresh_token) throw new SendError('reconnect',401);
  const response = await fetch(microsoft ? 'https://login.microsoftonline.com/common/oauth2/v2.0/token':'https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:connection.refresh_token,client_id:client,client_secret:secret}),signal:AbortSignal.timeout(20000)});
  if (!response.ok) throw new SendError('reconnect',401);
  const tokens = await response.json();
  const {error} = await db.from('email_connections').update({access_token:tokens.access_token,refresh_token:tokens.refresh_token || connection.refresh_token,token_expires_at:new Date(Date.now()+tokens.expires_in*1000).toISOString()}).eq('id',connection.id).eq('user_id',connection.user_id);
  if (error) throw new SendError('storage',500);
  return tokens.access_token;
}
export async function graphAttachments(token:string,externalId:string) {
  let url:string | undefined = `${graphBase}/messages/${encodeURIComponent(externalId)}/attachments`;
  const attachments:any[]=[];
  while(url) {
    if (!url.startsWith('https://graph.microsoft.com/v1.0/')) throw new SendError('attachment_missing');
    const data:any=await providerCall(url,token);
    for(const a of data.value || []) {
      if(a['@odata.type']==='#microsoft.graph.fileAttachment') attachments.push({id:a.id,filename:a.name,mimeType:a.contentType || 'application/octet-stream',content:a.contentBytes});
      else attachments.push({id:a.id,unsupported:true});
    }
    url=data['@odata.nextLink'];
  }
  return attachments;
}
export async function gmailOriginal(token:string,externalId:string) {
  const data=await providerCall(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(externalId)}?format=full`,token);
  const headers=data.payload?.headers || [];
  const header=(name:string)=>headers.find((h:any)=>h.name.toLowerCase()===name)?.value;
  const attachments:any[]=[];
  const walk=async(part:any)=>{
    if(part.filename) {
      const id=part.body?.attachmentId || part.partId;
      const bytes=part.body?.attachmentId ? await providerCall(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(externalId)}/attachments/${encodeURIComponent(part.body.attachmentId)}`,token) : part.body;
      const content=(bytes?.data || '').replace(/-/g,'+').replace(/_/g,'/');
      attachments.push({id,filename:part.filename,mimeType:part.mimeType,content});
    }
    for(const child of part.parts || []) await walk(child);
  };
  await walk(data.payload);
  return {message_id:header('message-id'),reference_ids:(header('references') || '').match(/<[^>]+>/g) || [],attachments};
}
export async function deliverEmail(req: Request, queuedOwner?: string, queuedVersion?: string) {
  if(req.method==='OPTIONS') return new Response('ok',{headers:corsHeaders});
  if(req.method!=='POST') return json({errorCode:'method'},405);
  let db:any, draft:any, owner:string | undefined;
  let delivered=false, claimed=false;
  let acceptedSentPatch: Record<string, unknown> | undefined;
  try {
    const url=Deno.env.get('SUPABASE_URL');
    const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const anon=Deno.env.get('SUPABASE_ANON_KEY');
    if(!url || !service || !anon) throw new SendError('configuration',500);
    const auth=req.headers.get('Authorization');
    if(!queuedOwner && !auth?.startsWith('Bearer ')) return json({errorCode:'session'},401);
    const authClient=createClient(url,anon,{global:{headers:{Authorization:auth || ''}}});
    const authResult=queuedOwner ? {data:{user:{id:queuedOwner,email:''}},error:null} : await authClient.auth.getUser();
    const {data:{user},error:authError}=authResult;
    if(authError || !user) return json({errorCode:'session'},401);
    owner=user.id; db=createClient(url,service);
    const parsed=SendSchema.safeParse(await req.json());
    if(!parsed.success) return json({errorCode:'validation'},400);
    const input=parsed.data;
    const originalId=input.originalId || input.replyToEmailId;
    const mode=input.replyToEmailId && input.mode==='new' ? 'reply' : input.mode;
    if(mode!=='new' && !originalId) throw new SendError('original_missing');
    if(input.draftId) {
      const result=await db.from('emails').select('*').eq('id',input.draftId).eq('user_id',owner).maybeSingle();
      draft=result.data;
      if(result.error || !draft) throw new SendError('draft_missing');
      if(draft.smtp_accepted_at || draft.folder==='sent' || draft.send_status==='sent') return json({success:true,messageId:draft.message_id});
      if(draft.send_status==='sending' || draft.send_status==='uncertain') throw new SendError('uncertain',409);
      if(queuedOwner && !mayDeliver(draft)) throw new SendError('draft_missing');
      if(!queuedOwner && draft.folder!=='drafts') throw new SendError('draft_missing');
    } else {
      // Legacy callers also receive a durable record before any external side effect.
      const result=await db.from('emails').insert({user_id:owner,external_id:`servio-draft-${crypto.randomUUID()}`,folder:'drafts',send_status:'draft',from_email:user.email || '',to_emails:input.to,cc_emails:input.cc,subject:input.subject,body_text:input.body,body_html:safeHtml(input.html || escapeHtml(input.body)),received_at:new Date().toISOString()}).select('*').single();
      if(result.error) throw new SendError('storage',500);
      draft=result.data;
    }
    let query=db.from('email_connections').select('*').eq('user_id',owner).eq('is_active',true);
    if(input.connection_id || draft.connection_id) query=query.eq('id',input.connection_id || draft.connection_id);
    const {data:connection,error:connectionError}=await query.order('created_at',{ascending:false}).limit(1).single();
    if(connectionError || !connection) throw new SendError('mailbox');
    let original:any;
    if(originalId) {
      const result=await db.from('emails').select('*').eq('id',originalId).eq('user_id',owner).maybeSingle();
      original=result.data;
      if(result.error || !original || original.folder==='drafts') throw new SendError('original_missing');
      if(original.connection_id!==connection.id && mode!=='forward') throw new SendError('source_mailbox');
    }
    let token:string | undefined, password:string | undefined;
    if(connection.provider==='imap') {
      if(!connection.smtp_host || !connection.encrypted_password || !connection.imap_host) throw new SendError('configuration');
      password=await decryptPassword(connection.encrypted_password,service);
    } else token=await accessToken(db,connection);
    const attachments=[...input.attachments];
    if(original && (input.originalAttachments.length || !original.message_id)) {
      // Resolve originals using only the owned source mailbox; never fetch client-supplied URLs.
      let source=connection, sourceToken=token, sourcePassword=password;
      if(original.connection_id!==connection.id) {
        const result=await db.from('email_connections').select('*').eq('id',original.connection_id).eq('user_id',owner).eq('is_active',true).single();
        if(result.error || !result.data) throw new SendError('original_missing');
        source=result.data;
        if(source.provider==='imap') sourcePassword=await decryptPassword(source.encrypted_password,service);
        else sourceToken=await accessToken(db,source);
      }
      let fetched:any;
      if(source.provider==='imap' && sourcePassword) fetched=await originalImap(source,sourcePassword,original);
      else if(source.provider==='gmail' && sourceToken) fetched=await gmailOriginal(sourceToken,original.external_id);
      else if(sourceToken) {
        const data=await providerCall(`${graphBase}/messages/${encodeURIComponent(original.external_id)}?$select=internetMessageId,internetMessageHeaders`,sourceToken);
        fetched={message_id:data.internetMessageId,reference_ids:(data.internetMessageHeaders?.find((h:any)=>h.name.toLowerCase()==='references')?.value || '').match(/<[^>]+>/g) || [],attachments:input.originalAttachments.length ? await graphAttachments(sourceToken,original.external_id) : []};
      }
      if(!fetched) throw new SendError('original_missing');
      original={...original,message_id:fetched.message_id || original.message_id,reference_ids:fetched.reference_ids || original.reference_ids};
      const selected=selectOriginals<{id: string; filename: string; mimeType: string; content: string; unsupported?: boolean}>(fetched.attachments,input.originalAttachments);
      if(selected.some((a:any)=>a.unsupported || !a.content)) throw new SendError('attachment_missing');
      attachments.push(...selected);
      original.thread_id = original.thread_id || original.reference_ids?.[0] || original.message_id;
      await db.from('emails').update({message_id:original.message_id,reference_ids:original.reference_ids,thread_id:original.thread_id}).eq('id',original.id).eq('user_id',owner);
    }
    assertAttachments(attachments);
    if(['reply','replyAll'].includes(mode) && !messageId(original?.message_id)) throw new SendError('original_missing');
    const mid=messageId(draft.message_id) || `<${crypto.randomUUID()}@${connection.email_address.split('@')[1]}>`;
    const headers=replyHeaders(original || {},mode);
    const html=safeHtml(input.html || escapeHtml(input.body));
    const raw=await buildMime({from:connection.email_address,to:input.to,cc:input.cc,bcc:input.bcc,subject:input.subject,text:input.body,html,messageId:mid,date:new Date(),...headers,attachments:mimeAttachments(attachments)});
    let claimQuery=db.from('emails').update({send_status:'sending',message_id:mid,connection_id:connection.id}).eq('id',draft.id).eq('user_id',owner).is('smtp_accepted_at',null).eq('folder',queuedOwner ? 'scheduled':'drafts').in('send_status',queuedOwner ? ['queued']:['draft','failed']).lte(queuedOwner ? 'send_at':'received_at',new Date().toISOString()).select('id');
    if(queuedVersion)claimQuery=claimQuery.eq('updated_at',queuedVersion);
    const claim=await claimQuery;
    if(claim.error) throw new SendError('storage',500);
    if(!claim.data?.length) throw new SendError('uncertain',409);
    claimed=true;
    const usage=await consumeUsageOrReject(owner,'email',corsHeaders);
    if(usage) {await db.from('emails').update({send_status:'failed'}).eq('id',draft.id).eq('user_id',owner);return usage;}
    let externalId=mid.replace(/[<>]/g,''),threadId=original?.thread_id || original?.message_id || mid;
    const warnings:string[]=[];
    if(connection.provider==='imap' && password) {
      const smtpPassword = password;
      warnings.push(...await acceptedSmtpDelivery(
        onAccepted => sendSmtp(connection,smtpPassword,raw,[...input.to,...input.cc,...input.bcc],onAccepted),
        async () => {
          delivered=true;
          const smtpAcceptedAt=new Date().toISOString();
          acceptedSentPatch={smtp_accepted_at:smtpAcceptedAt,folder:'sent',send_status:'sent',send_at:null,undo_until:null,send_payload:null,send_error:null,external_id:externalId,message_id:mid,reference_ids:headers.references || [],thread_id:threadId,from_email:connection.email_address,to_emails:input.to,cc_emails:input.cc,subject:input.subject,body_text:input.body,body_html:html,snippet:input.body.slice(0,160),is_read:true,received_at:smtpAcceptedAt,has_attachments:attachments.length>0,attachment_metadata:attachments.map((a,i)=>({id:`part-${i}`,name:a.filename,type:a.mimeType,sizeKB:Math.ceil(atob(a.content).length/1024)})),draft_data:null};
          // Retry storage only, never SMTP. No IMAP connection is opened before this receipt is durable.
          for(let attempt=0;attempt<3;attempt++) {
            const {error,data}=await db.from('emails').update(acceptedSentPatch).eq('id',draft.id).eq('user_id',owner).select('id');
            if(!error && data?.length) return;
          }
          throw new SendError('storage_sent',500);
        },
        () => appendSent(connection,smtpPassword,raw),
      ));
      if(warnings.includes('sent_copy')) console.warn('[mail-send] SMTP accepted; Sent copy failed or exceeded 10 seconds');
      return json({success:true,messageId:mid,warnings});
    } else if(connection.provider==='outlook' && token) {
      const graphMessage:any={subject:input.subject,body:{contentType:'HTML',content:html},toRecipients:graphRecipients(input.to),ccRecipients:graphRecipients(input.cc),bccRecipients:graphRecipients(input.bcc),attachments:attachments.map(a=>({'@odata.type':'#microsoft.graph.fileAttachment',name:a.filename,contentType:a.mimeType,contentBytes:a.content}))};
      const graphToken = token;
      const metadataSaved = await acceptedOutlookDelivery(
        async () => {
          if(mode==='new' || (mode==='forward' && original?.connection_id!==connection.id)) {
            await providerCall(`${graphBase}/sendMail`,graphToken,'POST',{message:{...graphMessage,internetMessageHeaders:[{name:'x-servio-message-id',value:mid}]},saveToSentItems:true});
          } else {
            await providerCall(`${graphBase}/messages/${encodeURIComponent(original.external_id)}/${mode}`,graphToken,'POST',{message:graphMessage});
          }
        },
        async () => {
          delivered=true;
          acceptedSentPatch={folder:'sent',send_status:'sent',send_at:null,undo_until:null,send_payload:null,send_error:null,external_id:externalId,message_id:mid,reference_ids:headers.references || [],thread_id:threadId,from_email:connection.email_address,to_emails:input.to,cc_emails:input.cc,subject:input.subject,body_text:input.body,body_html:html,snippet:input.body.slice(0,160),is_read:true,is_starred:false,received_at:new Date().toISOString(),has_attachments:attachments.length>0,attachment_metadata:attachments.map((a,i)=>({id:`part-${i}`,name:a.filename,type:a.mimeType,sizeKB:Math.ceil(atob(a.content).length/1024)})),draft_data:null};
          // Only storage is retried. Never POST to Graph again after acceptance.
          for(let attempt=0;attempt<3;attempt++) {
            const {error,data}=await db.from('emails').update(acceptedSentPatch).eq('id',draft.id).eq('user_id',owner).select('id');
            if(!error && data?.length) return;
          }
          throw new SendError('storage_sent',500);
        },
        async signal => {
        // Graph owns RFC Message-ID generation. Only enrich metadata after Sent is durable.
        const sent=await providerCall(`${graphBase}/mailFolders/sentitems/messages?$top=10&$orderby=sentDateTime desc&$select=id,internetMessageId,conversationId,subject,toRecipients,sentDateTime`,graphToken,'GET',undefined,signal);
        const match=sent.value?.find((m:any)=>m.subject===input.subject && new Date(m.sentDateTime).getTime()>Date.now()-120000 && input.to.every(a=>m.toRecipients?.some((r:any)=>r.emailAddress.address.toLowerCase()===a.toLowerCase())));
        if(match && !signal.aborted) {
          const patch={external_id:match.id,thread_id:match.conversationId || threadId,message_id:match.internetMessageId || mid};
          const {error,data}=await db.from('emails').update(patch).eq('id',draft.id).eq('user_id',owner).eq('send_status','sent').abortSignal(signal).select('id');
          if(error || !data?.length) throw new SendError('storage_sent',500);
          draft.message_id=patch.message_id;
        }
        },
      );
      if(!metadataSaved) console.warn('[mail-send] Outlook accepted; optional Sent lookup failed or exceeded 10 seconds');
      return json({success:true,messageId:draft.message_id || mid,warnings});
    } else if(connection.provider==='gmail' && token) {
      const result=await providerCall('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',token,'POST',{raw:Buffer.from(raw).toString('base64url'),...(['reply','replyAll'].includes(mode) && original?.thread_id ? {threadId:original.thread_id}:{})});
      delivered=true;externalId=result.id;threadId=result.threadId || threadId;
    } else throw new SendError('configuration');
    const {error:saveError}=await db.from('emails').update({folder:'sent',send_status:'sent',send_at:null,undo_until:null,send_payload:null,send_error:null,external_id:externalId,message_id:draft.message_id || mid,reference_ids:headers.references || [],thread_id:threadId,from_email:connection.email_address,to_emails:input.to,cc_emails:input.cc,subject:input.subject,body_text:input.body,body_html:html,snippet:input.body.slice(0,160),is_read:true,is_starred:false,received_at:new Date().toISOString(),has_attachments:attachments.length>0,attachment_metadata:attachments.map((a,i)=>({id:`part-${i}`,name:a.filename,type:a.mimeType,sizeKB:Math.ceil(atob(a.content).length/1024)})),draft_data:null}).eq('id',draft.id).eq('user_id',owner);
    if(saveError) warnings.push('storage_sent');
    return json({success:true,messageId:draft.message_id || mid,warnings});
  } catch(error) {
    const rawCode=error instanceof Error ? error.message : '';
    const smtpError=error as {code?: string; responseCode?: number};
    const code=error instanceof SendError ? error.code : ['attachment_size','attachment_missing','original_missing'].includes(rawCode) ? rawCode : smtpError.code==='EAUTH' || /auth|login|credentials/i.test(rawCode) ? 'reconnect' : smtpError.responseCode || smtpError.code==='EENVELOPE' ? 'provider' : 'network';
    const uncertain=claimed && !delivered && (code==='network');
    if(db && draft && owner && claimed) {
      if(acceptedSentPatch) await db.from('emails').update(acceptedSentPatch).eq('id',draft.id).eq('user_id',owner);
      else await db.from('emails').update({send_status:delivered ? 'sent':uncertain ? 'uncertain':'failed',send_error:code}).eq('id',draft.id).eq('user_id',owner).is('smtp_accepted_at',null).eq('send_status','sending');
    }
    if(delivered) return json({success:true,warnings:['storage_sent']});
    console.error('send-email failed', {code,uncertain});
    return json({errorCode:uncertain ? 'uncertain':code},error instanceof SendError ? error.status : 500);
  }
}
