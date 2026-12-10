import { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type React from 'react';
import type { MailItem, AnalysisResult, ToneOfVoice, Language, TemplateItem, Category, Urgency, Sentiment } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Paperclip, Sparkles, Mail as MailIcon, Trash2, FileText, MoreHorizontal,
  Undo2, Inbox, Archive, Star, MailOpen, Tag, Printer, Code, Download, Ban, X,
  Reply, ReplyAll, Forward, Clock, CheckCircle2, ShieldAlert, ChevronDown,
} from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { generateSmartReplies } from '@/lib/ai/orchestrator';
import { analyzeEmail } from '@/lib/ai';
import { useToast } from '@/hooks/use-toast';
import { SecurityError, handleSecurityError } from '@/lib/security';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/AuthProvider';
import { ComposeEmail } from '@/components/ComposeEmail';
import type { EmailConnection } from '@/types/email';
import { canReplyAll, type ComposeMode } from '@/lib/mail-compose';
import { useBlockedSenders } from '@/hooks/useBlockedSenders';
import { MailConversation } from '@/components/inbox/MailConversation';
import { SenderCustomer, MailAttachmentActions } from '@/components/inbox/MailBusiness';
import { useMailCommercial } from '@/hooks/useMailCommercial';
import { MailServioBar } from '@/components/inbox/MailServioBar';

export interface MailActions {
  onSnooze: (mail: MailItem) => void;
  onUnsnooze: (mail: MailItem) => void;
  onArchive: (mail: MailItem) => void;
  onDelete: (mail: MailItem) => void;
  onSpam: (mail: MailItem) => void;
  onRestore: (mail: MailItem) => void;
  onToggleStar: (mail: MailItem) => void;
  onToggleRead: (mail: MailItem) => void;
  onSaveLabels: (mail: MailItem, labels: string[]) => void;
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]!));

function buildEml(mail: MailItem): string {
  const lines = [
    `From: ${mail.from}${mail.fromEmail && mail.fromEmail !== mail.from ? ` <${mail.fromEmail}>` : ''}`,
    `To: ${mail.to.join(', ')}`,
    ...(mail.cc?.length ? [`Cc: ${mail.cc.join(', ')}`] : []),
    `Subject: ${mail.subject}`,
    `Date: ${new Date(mail.receivedAt).toUTCString()}`,
    ...(mail.externalId ? [`Message-ID: <${mail.externalId}>`] : []),
    'MIME-Version: 1.0',
  ];
  if (mail.bodyHtml) lines.push('Content-Type: text/html; charset=UTF-8', '', mail.bodyHtml);
  else lines.push('Content-Type: text/plain; charset=UTF-8', '', mail.bodyText || mail.body || '');
  return lines.join('\r\n');
}

const ActionIcon = ({ label, onClick, children, className = '' }: { label: string; onClick: () => void; children: React.ReactNode; className?: string }) => (
  <Tooltip>
    <TooltipTrigger asChild><Button variant="ghost" size="icon" className={`h-11 w-11 shrink-0 ${className}`} aria-label={label} onClick={onClick}>{children}</Button></TooltipTrigger>
    <TooltipContent>{label}</TooltipContent>
  </Tooltip>
);

interface HeaderMenuProps {
  mail: MailItem;
  actions: MailActions;
  ownAddresses: string[];
  onCompose: (mode: ComposeMode) => void;
  onLabels: () => void;
  onPrint: () => void;
  onOriginal: () => void;
  onDownload: () => void;
  onBlock: (phishing?: boolean) => void;
  onResolved: () => void;
}

function MailHeaderMenu({ mail, actions, ownAddresses, onCompose, onLabels, onPrint, onOriginal, onDownload, onBlock, onResolved }: HeaderMenuProps) {
  const { t } = useTranslation();
  const compactOnly = 'min-[900px]:hidden';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={t('mailActions.more')}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem className={compactOnly} onClick={() => onCompose('reply')}><Reply className="mr-2 h-4 w-4" />{t('compose.reply')}</DropdownMenuItem>
        {canReplyAll(mail, ownAddresses) && <DropdownMenuItem className={compactOnly} onClick={() => onCompose('replyAll')}><ReplyAll className="mr-2 h-4 w-4" />{t('compose.replyAll')}</DropdownMenuItem>}
        <DropdownMenuItem className={compactOnly} onClick={() => onCompose('forward')}><Forward className="mr-2 h-4 w-4" />{t('compose.forward')}</DropdownMenuItem>
        {['inbox', 'archive', 'snoozed'].includes(mail.folder || 'inbox') && <DropdownMenuItem className={compactOnly} onClick={() => actions.onSnooze(mail)}><Clock className="mr-2 h-4 w-4" />{t('mailReminders.snooze')}</DropdownMenuItem>}
        <DropdownMenuItem className={compactOnly} onClick={() => actions.onToggleRead(mail)}>{mail.unread ? <MailOpen className="mr-2 h-4 w-4" /> : <MailIcon className="mr-2 h-4 w-4" />}{mail.unread ? t('mailActions.markRead') : t('mailActions.markUnread')}</DropdownMenuItem>
        <DropdownMenuItem className={compactOnly} onClick={() => actions.onToggleStar(mail)}><Star className="mr-2 h-4 w-4" />{mail.starred ? t('mailActions.unstar') : t('mailActions.star')}</DropdownMenuItem>
        <DropdownMenuSeparator className={compactOnly} />
        <DropdownMenuItem onClick={onLabels}><Tag className="mr-2 h-4 w-4" />{t('mailActions.labels')}</DropdownMenuItem>
        <DropdownMenuItem onClick={onPrint}><Printer className="mr-2 h-4 w-4" />{t('mailActions.print')}</DropdownMenuItem>
        <DropdownMenuItem onClick={onOriginal}><Code className="mr-2 h-4 w-4" />{t('mailActions.viewOriginal')}</DropdownMenuItem>
        <DropdownMenuItem onClick={onDownload}><Download className="mr-2 h-4 w-4" />{t('mailActions.downloadEml')}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => actions.onSpam(mail)}><Ban className="mr-2 h-4 w-4" />{t('mailActions.markSpam')}</DropdownMenuItem>
        <DropdownMenuItem onClick={() => onBlock()}><Ban className="mr-2 h-4 w-4" />{t('mailSenders.block')}</DropdownMenuItem>
        <DropdownMenuItem onClick={() => onBlock(true)} className="text-destructive focus:text-destructive"><ShieldAlert className="mr-2 h-4 w-4" />{t('mailActions.markPhishing')}</DropdownMenuItem>
        <DropdownMenuItem onClick={onResolved}><CheckCircle2 className="mr-2 h-4 w-4" />{t('mailActions.markResolved')}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface MailDetailProps {
  mail: MailItem | null;
  className?: string;
  actions?: MailActions;
  connections?: EmailConnection[];
  onDraftSaved?: () => void;
  composeRequest?: { id: string; mode: ComposeMode; nonce: number };
}

export function MailDetail({ mail, className, actions, connections = [], onDraftSaved, composeRequest }: MailDetailProps) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const blockedPrefs = useBlockedSenders();
  const commercial = useMailCommercial(mail);
  const ownAddresses = connections.map(connection => connection.email_address);
  const [composeMode, setComposeMode] = useState<ComposeMode | null>(null);
  const [reminderCompose, setReminderCompose] = useState(false);
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [labelDraft, setLabelDraft] = useState<string[]>([]);
  const [newLabel, setNewLabel] = useState('');
  const [originalOpen, setOriginalOpen] = useState(false);
  const [documentsOpen, setDocumentsOpen] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [reply, setReply] = useState('');
  const [isGeneratingReply, setIsGeneratingReply] = useState(false);
  const [, setIsEditingReply] = useState(false);
  const [tone, setTone] = useState<ToneOfVoice>('Neutraal');
  const [language] = useState<Language>('NL');
  const [threadSummary, setThreadSummary] = useState<string | null>(null);
  const [threadMessageCount, setThreadMessageCount] = useState(1);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [userTemplates, setUserTemplates] = useState<TemplateItem[]>([]);
  const autoGeneratedForRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void supabase.from('templates').select('id, name, category, language, body, updated_at').eq('user_id', user.id).then(({ data, error }) => {
      if (!cancelled && !error && data) setUserTemplates(data.map(template => ({ id: template.id, name: template.name, category: template.category as TemplateItem['category'], language: template.language as Language, body: template.body || '', updatedAt: template.updated_at })));
    });
    return () => { cancelled = true; };
  }, [user?.id]);

  const loadThreadSummary = async (force = false) => {
    if (!mail) return;
    setIsSummarizing(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) return;
      const { data, error } = await supabase.functions.invoke('summarize-thread', { body: { emailId: mail.id, ...(force ? { force: true } : {}) }, headers: { Authorization: `Bearer ${session.session.access_token}` } });
      if (!error && data?.success) {
        setThreadSummary(data.summary);
        setThreadMessageCount(data.messageCount || 1);
        if (force) toast({ title: t('mailServio.reanalyze') });
      }
    } catch (error) {
      console.warn('Thread summary failed:', error);
    } finally {
      setIsSummarizing(false);
    }
  };

  useEffect(() => {
    setComposeMode(null);
    setReminderCompose(false);
    setDocumentsOpen(false);
    setReply('');
    setAnalysis(null);
    setIsEditingReply(false);
    setThreadSummary(null);
    setThreadMessageCount(1);
    autoGeneratedForRef.current = null;
    if (mail) void loadThreadSummary();
  }, [mail?.id]);

  useEffect(() => {
    if (composeRequest?.id === mail?.id && composeRequest) setComposeMode(composeRequest.mode);
  }, [composeRequest, mail?.id]);

  useEffect(() => {
    const unhappy = analysis?.sentiment === 'Negatief' || mail?.customerSentiment === 'unhappy';
    if (unhappy) setTone('Empathisch');
    else if (analysis?.urgency === 'Hoog') setTone('Formeel');
  }, [analysis?.sentiment, analysis?.urgency, mail?.customerSentiment]);

  const recommendedTemplate = useMemo(() => {
    if (!analysis || !userTemplates.length) return null;
    const exact = userTemplates.find(template => template.category === analysis.category && template.language === language);
    if (exact) return exact;
    return userTemplates.find(template => template.category === analysis.category)
      || userTemplates.find(template => template.category === 'Algemeen' && template.language === language)
      || userTemplates.find(template => template.category === 'Algemeen') || null;
  }, [analysis?.category, language, userTemplates]);

  const generateAiReply = async () => {
    if (!mail) return;
    setIsGeneratingReply(true);
    try {
      const result = await generateSmartReplies({ mail, tone, language, analysis });
      if (result.success && result.variants?.length) {
        setReply(result.variants[0].content);
        setComposeMode('reply');
      } else throw new Error('No variants generated');
    } catch (error) {
      console.error('Reply generation failed:', error);
      toast({ title: 'Antwoord genereren mislukt', description: 'Er is een fout opgetreden bij het genereren van het antwoord. Probeer het opnieuw.', variant: 'destructive' });
    } finally {
      setIsGeneratingReply(false);
    }
  };

  useEffect(() => {
    if (!mail || !analysis || autoGeneratedForRef.current === mail.id || reply || isGeneratingReply) return;
    autoGeneratedForRef.current = mail.id;
    void generateAiReply();
  }, [analysis?.category, mail?.id]);

  const analyzeCurrentMail = async () => {
    if (!mail) return;
    setIsAnalyzing(true);
    try {
      const result = await analyzeEmail(mail);
      autoGeneratedForRef.current = null;
      setAnalysis(result);
    } catch (error) {
      const errorMessage = error instanceof SecurityError ? error.message : handleSecurityError(error);
      console.error('Analysis failed:', error);
      toast({ title: 'Analyse mislukt', description: errorMessage, variant: 'destructive' });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCategoryChange = async (newCategory: string) => {
    if (!mail) return;
    const original = analysis?.category || mail.aiCategory || 'Overig';
    if (original === newCategory) return;
    autoGeneratedForRef.current = mail.id;
    setAnalysis(previous => previous ? { ...previous, category: newCategory as Category, fromCorrection: true } : {
      summary: threadSummary || '', bullets: [], category: newCategory as Category,
      urgency: (mail.aiUrgency || 'Normaal') as Urgency, sentiment: 'Neutraal', fromCorrection: true,
    });
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) return;
      const senderEmail = (mail.fromEmail || mail.from).toLowerCase().trim() || null;
      let existingId: string | null = null;
      let existingCount = 0;
      if (senderEmail) {
        const { data: existing } = await supabase.from('email_category_corrections').select('id, correction_count').eq('user_id', currentUser.id).eq('sender_email', senderEmail).eq('corrected_category', newCategory).maybeSingle();
        if (existing) { existingId = existing.id; existingCount = existing.correction_count || 1; }
      }
      const correction = {
        user_id: currentUser.id, email_id: mail.id, sender_email: senderEmail, original_category: original,
        corrected_category: newCategory, email_subject: mail.subject, email_snippet: (mail.snippet || mail.bodyText || '').substring(0, 200),
      };
      if (existingId) await supabase.from('email_category_corrections').update({ ...correction, correction_count: existingCount + 1, updated_at: new Date().toISOString() }).eq('id', existingId);
      else await supabase.from('email_category_corrections').insert(correction);
      await supabase.from('emails').update({ ai_category: newCategory, category_from_correction: true }).eq('id', mail.id).eq('user_id', currentUser.id);
      toast({ title: '✓ Correctie opgeslagen', description: 'De AI leert van je aanpassing.' });
    } catch (error) {
      console.warn('Failed to log category correction:', error);
    }
  };

  const handleUrgencyChange = (urgency: string) => {
    autoGeneratedForRef.current = mail?.id || null;
    setAnalysis(previous => previous ? { ...previous, urgency: urgency as Urgency } : mail ? {
      summary: threadSummary || '', bullets: [], category: (mail.aiCategory || 'Overig') as Category,
      urgency: urgency as Urgency, sentiment: 'Neutraal',
    } : previous);
  };

  const applyTemplate = () => {
    if (!recommendedTemplate || !mail) return;
    const customerName = (mail.from || '').split(/[<\s]/)[0] || 'klant';
    setReply(recommendedTemplate.body.replace(/\{\{naam\}\}/g, customerName));
    setComposeMode('reply');
    setIsEditingReply(true);
    toast({ title: '📋 Template toegepast', description: recommendedTemplate.name });
  };

  const blockSender = (phishing = false) => {
    if (!mail) return;
    blockedPrefs.block.mutate(mail.fromEmail || mail.from, {
      onSuccess: () => { toast({ title: t(phishing ? 'mailActions.phishingTitle' : 'mailSenders.blocked') }); if (phishing) actions?.onSpam(mail); },
      onError: () => toast({ title: t('mailSenders.blockError'), variant: 'destructive' }),
    });
  };

  const openLabels = () => {
    if (!mail) return;
    setLabelDraft(mail.labels.filter(label => label === label.toLowerCase() || !/^[A-Z_]+$/.test(label)));
    setNewLabel('');
    setLabelsOpen(true);
  };
  const saveLabels = () => {
    if (!mail || !actions) return;
    const system = mail.labels.filter(label => /^[A-Z_]+$/.test(label) && label !== label.toLowerCase());
    actions.onSaveLabels(mail, [...system, ...labelDraft]);
    setLabelsOpen(false);
  };
  const addDraftLabel = () => {
    const value = newLabel.trim().slice(0, 40);
    if (value && !labelDraft.includes(value)) setLabelDraft([...labelDraft, value]);
    setNewLabel('');
  };

  const printMail = () => {
    if (!mail) return;
    const printWindow = window.open('', '_blank', 'noopener=no,width=800,height=900');
    if (!printWindow) return;
    const body = escapeHtml(mail.bodyText || buildEml(mail).split('\r\n\r\n').slice(1).join('\n').replace(/<[^>]+>/g, ''));
    printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(mail.subject)}</title><style>body{font-family:Inter,system-ui,sans-serif;padding:32px;color:#111}h1{font-size:20px}dl{font-size:13px;color:#555}pre{white-space:pre-wrap;font-family:inherit;font-size:14px;line-height:1.6}</style></head><body><h1>${escapeHtml(mail.subject)}</h1><dl><div>${escapeHtml(mail.from)}</div><div>${escapeHtml(mail.to.join(', '))}</div><div>${escapeHtml(new Date(mail.receivedAt).toLocaleString())}</div></dl><hr><pre>${body}</pre></body></html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const downloadEml = () => {
    if (!mail) return;
    const blob = new Blob([buildEml(mail)], { type: 'message/rfc822' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${(mail.subject || 'email').replace(/[^\w\- ]+/g, '').trim().slice(0, 60) || 'email'}.eml`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!mail) return (
    <div className={`flex items-center justify-center bg-card ${className}`}>
      <div className="text-center text-muted-foreground"><MailIcon className="mx-auto mb-4 h-16 w-16 opacity-30" /><p className="mb-2 text-xl">Selecteer een email</p><p className="text-sm">Kies een email uit de inbox om de details te bekijken</p></div>
    </div>
  );

  const received = new Date(mail.receivedAt);
  const now = new Date();
  const sameDay = received.toDateString() === now.toDateString();
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  const shortDate = sameDay
    ? new Intl.DateTimeFormat(i18n.language, { hour: '2-digit', minute: '2-digit' }).format(received)
    : received.toDateString() === yesterday.toDateString() ? t('mailServio.yesterday')
      : new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short' }).format(received);
  const fullDate = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'full', timeStyle: 'short' }).format(received);
  const initials = mail.from.replace(/<[^>]+>/g, '').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '@';
  const isUnhappy = analysis?.sentiment === 'Negatief' || mail.customerSentiment === 'unhappy';
  const composerOpen = composeMode !== null || reminderCompose;

  return (
    <ErrorBoundary>
      <div className={`flex min-w-0 flex-col overflow-hidden bg-background ${className}`}>
        <header className="shrink-0 border-b border-border/60 px-4 py-2 sm:px-6">
          <div className="flex min-h-11 items-start gap-2">
            <h1 className="line-clamp-2 min-w-0 flex-1 pt-2 text-lg font-semibold leading-6 tracking-tight text-foreground">{mail.subject}</h1>
            {actions && <TooltipProvider delayDuration={300}><div className="flex shrink-0 items-center" role="toolbar" aria-label={t('mailActions.more')}>
              <ActionIcon className="hidden min-[900px]:inline-flex" label={t('compose.reply')} onClick={() => setComposeMode('reply')}><Reply className="h-4 w-4" /></ActionIcon>
              {canReplyAll(mail, ownAddresses) && <ActionIcon className="hidden min-[900px]:inline-flex" label={t('compose.replyAll')} onClick={() => setComposeMode('replyAll')}><ReplyAll className="h-4 w-4" /></ActionIcon>}
              <ActionIcon className="hidden min-[900px]:inline-flex" label={t('compose.forward')} onClick={() => setComposeMode('forward')}><Forward className="h-4 w-4" /></ActionIcon>
              {['inbox', 'archive', 'snoozed'].includes(mail.folder || 'inbox') && <ActionIcon className="hidden min-[900px]:inline-flex" label={t('mailReminders.snooze')} onClick={() => actions.onSnooze(mail)}><Clock className="h-4 w-4" /></ActionIcon>}
              {mail.folder === 'snoozed' && <ActionIcon label={t('mailReminders.unsnooze')} onClick={() => actions.onUnsnooze(mail)}><Undo2 className="h-4 w-4" /></ActionIcon>}
              {mail.folder === 'trash' ? <ActionIcon label={t('mailActions.restore')} onClick={() => actions.onRestore(mail)}><Undo2 className="h-4 w-4" /></ActionIcon> : mail.folder === 'spam' ? <><ActionIcon label={t('mailActions.notSpam')} onClick={() => actions.onRestore(mail)}><Inbox className="h-4 w-4" /></ActionIcon><ActionIcon label={t('mailActions.delete')} onClick={() => actions.onDelete(mail)}><Trash2 className="h-4 w-4" /></ActionIcon></> : <>{mail.folder !== 'archive' && <ActionIcon label={t('mailActions.archive')} onClick={() => actions.onArchive(mail)}><Archive className="h-4 w-4" /></ActionIcon>}<ActionIcon label={t('mailActions.delete')} onClick={() => actions.onDelete(mail)}><Trash2 className="h-4 w-4" /></ActionIcon></>}
              <ActionIcon className="hidden min-[900px]:inline-flex" label={mail.unread ? t('mailActions.markRead') : t('mailActions.markUnread')} onClick={() => actions.onToggleRead(mail)}>{mail.unread ? <MailOpen className="h-4 w-4" /> : <MailIcon className="h-4 w-4" />}</ActionIcon>
              <ActionIcon className="hidden min-[900px]:inline-flex" label={mail.starred ? t('mailActions.unstar') : t('mailActions.star')} onClick={() => actions.onToggleStar(mail)}><Star className={`h-4 w-4 ${mail.starred ? 'fill-warning text-warning' : ''}`} /></ActionIcon>
              <MailHeaderMenu mail={mail} actions={actions} ownAddresses={ownAddresses} onCompose={setComposeMode} onLabels={openLabels} onPrint={printMail} onOriginal={() => setOriginalOpen(true)} onDownload={downloadEml} onBlock={blockSender} onResolved={() => toast({ title: '✅ Email afgehandeld', description: 'De email is gemarkeerd als afgehandeld.' })} />
            </div></TooltipProvider>}
          </div>
          <div className="flex min-h-11 items-center gap-2 text-sm">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">{initials}</div>
            <div className="min-w-0 shrink"><SenderCustomer key={mail.id} mail={mail} ownAddresses={ownAddresses} createRequest={commercial.createRequest} onCreated={commercial.onCreated} compact /></div>
            {mail.fromEmail && <span className="hidden min-w-0 truncate text-xs text-muted-foreground md:inline">&lt;{mail.fromEmail}&gt;</span>}
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" className="ml-auto h-11 min-w-0 gap-1 px-1 text-xs font-normal text-muted-foreground"><span className="truncate">· {mail.to.length === 1 ? t('mailServio.toMe') : mail.to.join(', ')} · {shortDate}</span><ChevronDown className="h-3.5 w-3.5 shrink-0" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)] p-3 text-sm">
                <p className="mb-2 font-semibold">{t('mailServio.recipients')}</p><p className="break-words"><span className="text-muted-foreground">{t('compose.to')}:</span> {mail.to.join(', ')}</p>
                {!!mail.cc?.length && <p className="mt-1 break-words"><span className="text-muted-foreground">{t('compose.cc')}:</span> {mail.cc.join(', ')}</p>}
                <p className="mt-2 text-xs text-muted-foreground">{fullDate}</p>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <MailServioBar mail={mail} analysis={analysis} threadSummary={threadSummary} threadMessageCount={threadMessageCount} isSummarizing={isSummarizing} isAnalyzing={isAnalyzing} commercial={commercial} actions={actions} ownAddresses={ownAddresses} onAnalyze={() => void analyzeCurrentMail()} onRefreshSummary={() => void loadThreadSummary(true)} onCategoryChange={newCategory => void handleCategoryChange(newCategory)} onUrgencyChange={handleUrgencyChange} onOpenDocuments={() => setDocumentsOpen(true)} onChanged={onDraftSaved} />

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
          <div className="mx-auto w-full max-w-full px-4 py-3 sm:px-8">
            {mail.followUpPending && <div role="status" className="mb-3 flex flex-wrap items-center gap-2 rounded-[10px] bg-muted/40 px-3 py-2"><p className="flex-1 text-sm font-medium">{t('mailServio.followUpPending')}</p><Button variant="outline" className="min-h-11 gap-2" onClick={() => { setComposeMode(null); setReminderCompose(true); }}><Sparkles className="h-4 w-4" />{t('mailReminders.compose')}</Button></div>}
            {mail.snoozedUntil && <p className="mb-2 text-xs text-muted-foreground">{t('mailReminders.until', { date: new Date(mail.snoozedUntil).toLocaleString(i18n.language) })}</p>}
            {mail.labels.includes('SNOOZED') && <Badge variant="secondary" className="mb-2">{t('mailReminders.label')}</Badge>}
            {isUnhappy && <p className="mb-3 rounded-[10px] bg-destructive/5 px-3 py-2 text-sm text-destructive">{t('mailServio.sentiment')}</p>}
            <MailConversation mail={mail} />
            {recommendedTemplate && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3"><p className="min-w-0 flex-1 truncate text-sm"><FileText className="mr-2 inline h-4 w-4 text-muted-foreground" />{t('mailServio.recommendedTemplate', { name: recommendedTemplate.name })}</p><Button variant="outline" className="min-h-11" onClick={applyTemplate}>{t('mailServio.useTemplate')}</Button></div>}
          </div>
        </div>

        <div className={`shrink-0 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] ${composerOpen ? 'max-h-[75%] overflow-y-auto' : ''}`}>
          {composerOpen ? <ComposeEmail key={reminderCompose ? `reminder-${mail.id}` : `reply-${mail.id}`} open inline dock reminder={reminderCompose} mode={reminderCompose ? 'replyAll' : composeMode || 'reply'} mail={mail} connections={connections} hasConnection={connections.some(connection => connection.is_active)} onOpenChange={open => { if (!open) { setComposeMode(null); setReminderCompose(false); setReply(''); } }} onSaved={onDraftSaved} initialBody={reminderCompose ? undefined : reply || undefined} /> : <div className="flex h-14 flex-nowrap items-center gap-2 px-4 py-1.5 sm:px-6">
            <div className="flex items-center"><Button variant="outline" className="min-h-11 gap-2 rounded-r-none" onClick={() => setComposeMode('reply')}><Reply className="h-4 w-4" />{t('compose.reply')}</Button><DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="icon" className="h-11 w-11 rounded-l-none border-l-0" aria-label={t('mailServio.replyOptions')}><ChevronDown className="h-4 w-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="start"><DropdownMenuItem onClick={() => setComposeMode('replyAll')} disabled={!canReplyAll(mail, ownAddresses)}><ReplyAll className="mr-2 h-4 w-4" />{t('compose.replyAll')}</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>
            <Button variant="outline" className="min-h-11 gap-2 px-3 sm:px-4" aria-label={t('compose.forward')} onClick={() => setComposeMode('forward')}><Forward className="h-4 w-4" /><span className="hidden sm:inline">{t('compose.forward')}</span></Button>
            <Button className="ml-auto h-11 w-11 shrink-0 px-0 sm:w-auto sm:px-4" aria-label={isGeneratingReply ? t('mailServio.suggesting') : t('compose.suggest')} disabled={isGeneratingReply} onClick={() => void generateAiReply()}><Sparkles className="h-4 w-4" /><span className="hidden sm:inline">{isGeneratingReply ? t('mailServio.suggesting') : t('compose.suggest')}</span></Button>
          </div>}
        </div>
      </div>

      <Dialog open={documentsOpen} onOpenChange={setDocumentsOpen}>
        <DialogContent className="max-w-2xl"><DialogHeader><DialogTitle>{t('mailServio.attachmentsTitle')}</DialogTitle><DialogDescription>{t('mailServio.attachmentsDescription')}</DialogDescription></DialogHeader><div className="max-h-[60vh] overflow-y-auto"><MailAttachmentActions key={mail.id} mail={mail} suggestion /></div><DialogFooter><Button variant="outline" onClick={() => setDocumentsOpen(false)}>{t('mailActions.close')}</Button></DialogFooter></DialogContent>
      </Dialog>
      <Dialog open={labelsOpen} onOpenChange={setLabelsOpen}>
        <DialogContent><DialogHeader><DialogTitle>{t('mailActions.labelsTitle')}</DialogTitle></DialogHeader><div className="flex min-h-8 flex-wrap gap-2">{labelDraft.map(label => <Badge key={label} variant="secondary" className="gap-1 pr-1">{label}<button type="button" aria-label={`${t('mailActions.delete')} ${label}`} className="p-1" onClick={() => setLabelDraft(labelDraft.filter(item => item !== label))}><X className="h-3 w-3" /></button></Badge>)}</div><div className="flex gap-2"><Input value={newLabel} maxLength={40} placeholder={t('mailActions.labelsPlaceholder')} onChange={event => setNewLabel(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addDraftLabel(); } }} /><Button variant="outline" onClick={addDraftLabel}>{t('mailActions.add')}</Button></div><DialogFooter><Button variant="ghost" onClick={() => setLabelsOpen(false)}>{t('mailActions.cancel')}</Button><Button onClick={saveLabels}>{t('mailActions.save')}</Button></DialogFooter></DialogContent>
      </Dialog>
      <Dialog open={originalOpen} onOpenChange={setOriginalOpen}>
        <DialogContent className="max-w-2xl"><DialogHeader><DialogTitle>{t('mailActions.originalTitle')}</DialogTitle><DialogDescription>{t('mailActions.originalNote')}</DialogDescription></DialogHeader><pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap break-all rounded-[10px] bg-muted p-4 text-xs">{buildEml(mail).split('\r\n\r\n')[0]}</pre><DialogFooter><Button variant="outline" onClick={() => setOriginalOpen(false)}>{t('mailActions.close')}</Button></DialogFooter></DialogContent>
      </Dialog>
    </ErrorBoundary>
  );
}
