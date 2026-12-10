import { imapFlags, processedUidCheckpoint, type ImapState } from './incremental-sync.ts';
export interface ImapResult {tag:string;lines:string[];literals:Map<number,Uint8Array>}
export type ImapCommand = (command:string)=>Promise<ImapResult>;
export async function scanImap(sendCmd:ImapCommand,previous:ImapState,known:Set<string>,maxResults:number,parseMessage:(meta:string,bytes:Uint8Array)=>Record<string,unknown>|null) {
    const capabilities = await sendCmd("CAPABILITY");
    const condstore = capabilities.lines.some(line => /\bCONDSTORE\b/i.test(line));
    const selected = await sendCmd(condstore ? "SELECT INBOX (CONDSTORE)" : "SELECT INBOX");
    const metadata = selected.lines.join(" ");
    const uidValidity = metadata.match(/UIDVALIDITY (\d+)/i)?.[1];
    if (!uidValidity) throw new Error("De mailserver gaf geen geldige UIDVALIDITY terug.");
    const reset = previous.uidValidity !== uidValidity;
    const lastUid = reset ? 0 : previous.lastUid || 0;
    const uidMap: Record<string,string> = reset ? {} : {...previous.uidMap};
    const highestModseq = metadata.match(/HIGHESTMODSEQ (\d+)/i)?.[1];
    const bootstrap = reset || !Object.keys(uidMap).length;
    // Once per UIDVALIDITY, retrieve just Message-ID headers to map legacy cached mails.
    // Afterwards old mail needs only FLAGS; never fetch its immutable body again.
    const modifier = !bootstrap && condstore && previous.modseq && highestModseq ? ` (CHANGEDSINCE ${previous.modseq})` : "";
    const flagResult = await sendCmd(bootstrap
      ? "UID FETCH 1:* (UID FLAGS BODY.PEEK[HEADER.FIELDS (MESSAGE-ID)])"
      : `UID FETCH 1:* (UID FLAGS)${modifier}`);
    const flagMessages: any[] = [];
    for (let i=0;i<flagResult.lines.length;i++) {
      const line=flagResult.lines[i];const uid=line.match(/UID (\d+)/i)?.[1];if(!uid)continue;
      if(bootstrap) {
        const header=flagResult.literals.get(i);
        const messageId=header ? new TextDecoder().decode(header).replace(/\r?\n[ \t]+/g,' ').match(/^Message-ID:\s*(.+)$/im)?.[1]?.trim().replace(/^<|>$/g,'') : undefined;
        uidMap[uid]=messageId || `uid-${uid}`;
      }
      const external_id=uidMap[uid];
      if(external_id && known.has(external_id)) flagMessages.push({external_id,...imapFlags(line)});
    }
    const searchResult = await sendCmd(lastUid ? `UID SEARCH UID ${lastUid+1}:*` : "UID SEARCH ALL");
    const searchLine=searchResult.lines.find(line=>line.startsWith("* SEARCH"));
    // IMAP n:* can include n-1 when n exceeds the highest UID. Filter explicitly.
    const uids=(searchLine?.substring(9).trim().split(/\s+/) || []).map(Number).filter(uid=>Number.isSafeInteger(uid)&&uid>lastUid).sort((a,b)=>a-b);
    const alreadyKnown=new Set(uids.filter(uid=>uidMap[String(uid)] && known.has(uidMap[String(uid)])));
    const targetUids=uids.filter(uid=>!alreadyKnown.has(uid)).slice(0,maxResults);
    const processed=new Set(alreadyKnown);
    // Fetch messages in batches
    const messages: any[] = [...flagMessages];

    for (let i = 0; i < targetUids.length; i += 10) {
      const batch = targetUids.slice(i, i + 10);
      const uidRange = batch.join(",");

      const fetchResult = await sendCmd(`UID FETCH ${uidRange} (UID FLAGS INTERNALDATE BODY.PEEK[])`);

      // Parse FETCH responses
      let currentMeta = "";
      let currentLiteral: Uint8Array | null = null;

      for (let li = 0; li < fetchResult.lines.length; li++) {
        const line = fetchResult.lines[li];
        if (line.startsWith(`${fetchResult.tag} `)) break;

        const fetchMatch = line.match(/^\* \d+ FETCH \(/);
        if (fetchMatch) {
          // Process previous message if exists
          if (currentLiteral) {
            const parsed = parseMessage(currentMeta, currentLiteral);
            if (parsed && typeof parsed.external_id === 'string') { messages.push(parsed); const uid=Number(currentMeta.match(/UID (\d+)/i)?.[1]); if(uid) {processed.add(uid);uidMap[String(uid)]=parsed.external_id;} }
          }
          currentMeta = line;
          currentLiteral = null;
        } else if (currentMeta) {
          currentMeta += " " + line;
        }

        // Check for literal data
        if (fetchResult.literals.has(li)) {
          currentLiteral = fetchResult.literals.get(li)!;
        }
      }

      // Process last message
      if (currentLiteral) {
        const parsed = parseMessage(currentMeta, currentLiteral);
        if (parsed && typeof parsed.external_id === 'string') { messages.push(parsed); const uid=Number(currentMeta.match(/UID (\d+)/i)?.[1]); if(uid) {processed.add(uid);uidMap[String(uid)]=parsed.external_id;} }
      }
    }

    return {messages,state:{uidValidity,lastUid:processedUidCheckpoint(uids,processed,lastUid),uidMap,...(highestModseq?{modseq:highestModseq}:{})}};
}
