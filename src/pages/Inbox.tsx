import { useState, useEffect, useRef, lazy, Suspense, useCallback, useMemo } from 'react';
import type { PointerEvent as ReactPointerEvent, KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { MailItem } from '@/types';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Topbar } from '@/components/Topbar';
import { MailList } from '@/components/MailList';
import { ComposeEmail } from '@/components/ComposeEmail';
import { RateLimitBanner } from '@/components/RateLimitBanner';
import { SyncErrorBanner } from '@/components/SyncErrorBanner';

import { HelpTooltip } from '@/components/HelpTooltip';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Loader2, Mail, RefreshCw, Sparkles, PenSquare, Bell, Keyboard } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/hooks/use-toast';
import { useEmailConnections, useEmails } from '@/hooks/useEmailConnections';
import { emailToMailItem } from '@/types/email';
import { useInboxShortcuts, useMailShortcutPrefs } from '@/hooks/useInboxShortcuts';
import { INBOX_KEYS, runBulkMailAction, type BulkMailAction, type InboxCommand } from '@/lib/inbox-controls';
import { canReplyAll, type ComposeMode } from '@/lib/mail-compose';
import { clampMailListWidth } from '@/lib/mail-servio';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Helmet } from 'react-helmet-async';
import { ToastAction } from '@/components/ui/toast';
import type { MailActions } from '@/components/MailDetail';
import type { MailView } from '@/hooks/useEmailConnections';
import { FolderNav, FolderSelect } from '@/components/inbox/FolderNav';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { SnoozeDialog } from '@/components/inbox/SnoozeDialog';


const MailDetail = lazy(() => import('@/components/MailDetail').then(module => ({ default: module.MailDetail })));

const AUTO_SYNC_INTERVAL = 5 * 60 * 1000;

const Inbox = () => {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [selectedMail, setSelectedMail] = useState<MailItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const initialFilter = searchParams.get('filter') || 'all';
  const [filter, setFilter] = useState(initialFilter);
  const [view, setView] = useState<MailView>(initialFilter === 'starred' ? 'starred' : 'inbox');
  const [emptyTrashOpen, setEmptyTrashOpen] = useState(false);
  const [snoozeMail, setSnoozeMail] = useState<MailItem | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [draftMail, setDraftMail] = useState<MailItem | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const shortcutPrefs = useMailShortcutPrefs();
  const [focusedMailId, setFocusedMailId] = useState<string>();
  const [composeRequest, setComposeRequest] = useState<{id: string; mode: ComposeMode; nonce: number}>();
  const displayedMailsRef = useRef<MailItem[]>([]);
  const onDisplayedMails = useCallback((items: MailItem[]) => { displayedMailsRef.current = items; }, []);
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches);
  const [mailListWidth, setMailListWidth] = useState(300);
  const resizeRef = useRef<{ startX: number; startWidth: number } | null>(null);
  useEffect(() => {
    if (!user?.id) return;
    const saved = Number(localStorage.getItem(`servio_mail_list_width_${user.id}`));
    setMailListWidth(Number.isFinite(saved) && saved >= 260 && saved <= 420 ? saved : 300);
  }, [user?.id]);
  useEffect(() => {
    const mql = window.matchMedia('(min-width: 768px)');
    const onChange = () => setIsDesktop(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  const saveListWidth = useCallback((width: number) => {
    if (user?.id) localStorage.setItem(`servio_mail_list_width_${user.id}`, String(width));
  }, [user?.id]);
  const startListResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    resizeRef.current = { startX: event.clientX, startWidth: mailListWidth };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const resizeList = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!resizeRef.current) return;
    setMailListWidth(clampMailListWidth(resizeRef.current.startWidth + event.clientX - resizeRef.current.startX));
  };
  const stopListResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!resizeRef.current) return;
    resizeRef.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
    saveListWidth(mailListWidth);
  };
  const resizeListWithKeyboard = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;
    event.preventDefault();
    const width = event.key === 'Home' ? 300 : clampMailListWidth(mailListWidth + (event.key === 'ArrowRight' ? 20 : -20));
    setMailListWidth(width);
    saveListWidth(width);
  };
  const syncIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { connections, hasConnections, syncEmails, isLoading: connectionsLoading, refetch: refetchConnections } = useEmailConnections();
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const { emails, isLoading: emailsLoading, isLoadingMore, searchError, hasMore, loadMore, refetch: refetchEmails, snooze, markAsRead, markMultipleAsRead, markMultipleAsUnread, deleteMultiple, setStarred, setReadState, setLabels, moveToFolder, emptyTrash, counts } = useEmails(view, searchQuery, selectedConnectionId);

  const mails: MailItem[] = emails.map(emailToMailItem);
  const visibleMails: MailItem[] = selectedConnectionId
    ? mails.filter(m => m.connectionId === selectedConnectionId)
    : mails;

  useEffect(()=>{const id=searchParams.get('mail');if(!id||!user)return;let cancelled=false;void supabase.from('emails').select('*').eq('id',id).eq('user_id',user.id).maybeSingle().then(({data})=>{if(data&&!cancelled){setSelectedMail(emailToMailItem(data as unknown as Parameters<typeof emailToMailItem>[0]));hasAutoSelectedRef.current=true;}});return()=>{cancelled=true;};},[searchParams,user?.id]);

  const handleSearchChange = useCallback((query: string) => {
    setSearchQuery(query);
    setSelectedMail(null);
  }, []);

  useEffect(() => {
    const connected = searchParams.get('connected');
    if (connected) {
      const providerName = connected === 'gmail' ? 'Gmail' : connected === 'outlook' ? 'Outlook' : 'mailbox';
      toast({ title: "✅ Mailbox gekoppeld!", description: `Je ${providerName} is gekoppeld. Emails worden nu gesynchroniseerd...` });
      handleSync();
    }
  }, [searchParams]);

  useEffect(() => {
    if (hasConnections) {
      syncIntervalRef.current = setInterval(async () => {
        try {
          await syncEmails();
          await refetchEmails();
        } catch (error) {
          // Fout niet stil weggooien: connecties opnieuw ophalen zodat sync_error
          // uit de database zichtbaar wordt in de waarschuwingsbanner.
          console.error('Automatische synchronisatie mislukt:', error);
          await refetchConnections();
        }
      }, AUTO_SYNC_INTERVAL);
    }
    return () => { if (syncIntervalRef.current) clearInterval(syncIntervalRef.current); };
  }, [hasConnections, syncEmails, refetchEmails, refetchConnections]);


  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const syncPromise = (async () => { await syncEmails(); await refetchEmails(); return { completed: true }; })();
      const timeoutPromise = new Promise<{ completed: false }>((resolve) => setTimeout(() => resolve({ completed: false }), 15000));
      const result = await Promise.race([syncPromise, timeoutPromise]);
      
      if (result.completed) {
        toast({ title: "📧 Emails bijgewerkt", description: "Je inbox is gesynchroniseerd." });
      } else {
        toast({ title: "📧 Emails worden op de achtergrond gesynchroniseerd", description: "Dit kan een moment duren. Je inbox wordt automatisch bijgewerkt." });
        syncPromise.then(() => refetchEmails()).catch(() => {});
      }
    } catch (error) {
      await refetchConnections();
      const msg = error instanceof Error ? error.message : "Onbekende fout";
      const isAuthError = msg.toLowerCase().includes('token') || msg.toLowerCase().includes('auth') || msg.toLowerCase().includes('ingelogd');
      const isConnectionError = msg.toLowerCase().includes('koppel') || msg.toLowerCase().includes('connecti');
      
      toast({ 
        title: isAuthError ? "⚠️ Sessie verlopen" : isConnectionError ? "📧 Geen mailbox gevonden" : "Synchronisatie mislukt", 
        description: isAuthError 
          ? "Je sessie is verlopen. Log opnieuw in en probeer het opnieuw." 
          : isConnectionError 
            ? "Koppel eerst je mailbox via Mailbox Instellingen." 
            : `${msg}. Probeer het later opnieuw.`,
        variant: "destructive",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(()=>{const reopen=(event:Event)=>{const detail=(event as CustomEvent<{id:string;draft:import('@/lib/mail-compose').DraftData}>).detail;setDraftMail({id:detail.id,draftData:detail.draft} as MailItem);setComposeOpen(true);};window.addEventListener('servio-reopen-draft',reopen);return()=>window.removeEventListener('servio-reopen-draft',reopen);},[]);
  useEffect(()=>{if(view!=='scheduled')return;const timer=setInterval(()=>void refetchEmails(),5000);return()=>clearInterval(timer);},[view,refetchEmails]);
  const scheduledAction=async(mail:MailItem,action:'cancel'|'now',edit=false)=>{
    const {data,error}=await supabase.functions.invoke('scheduled-mail',{body:{action,draftId:mail.id}});
    if(error||data?.errorCode){toast({title:t('mailSchedule.error'),variant:'destructive'});return;}
    await refetchEmails();if(edit){setDraftMail({...mail,folder:'drafts',sendAt:undefined,sendError:undefined});setComposeOpen(true);}else toast({title:t(action==='cancel'?'mailSchedule.cancelled':'mailSchedule.scheduled')});
  };
  const handleMailSelect = (mail: MailItem) => {
    setComposeRequest(undefined);
    setFocusedMailId(mail.id);
    if(mail.folder==='scheduled'){setSelectedMail(mail);return;}
    if (mail.folder === 'drafts') {
      setDraftMail(mail);
      setComposeOpen(true);
      return;
    }
    setSelectedMail(mail);
    localStorage.setItem('servio_inbox_last_email', mail.id);
    if (mail.unread) markAsRead(mail.id).catch(failToast);
  };

  const failToast = (e?: unknown) => toast({
    title: t('mailActions.mailboxFailed'),
    description: e instanceof Error && e.message ? e.message : t('mailActions.actionFailedDesc'),
    variant: 'destructive',
  });

  const handleToggleStar = async (mail: MailItem) => {
    try { await setStarred(mail.id, !mail.starred); } catch (e) { failToast(e); }
  };

  const handleMove = async (mail: MailItem, folder: 'archive' | 'trash' | 'spam' | 'inbox') => {
    const titleKey = folder === 'archive' ? 'archived' : folder === 'trash' ? 'deleted' : folder === 'inbox' ? 'restored' : 'movedSpam';
    if (!(view === 'starred' && (folder === 'archive' || folder === 'inbox'))) setSelectedMail(null);
    try {
      const undo = await moveToFolder([mail.id], folder);
      toast({
        title: t(`mailActions.${titleKey}`),
        duration: 5000,
        action: (
          <ToastAction altText={t('mailActions.undo')} onClick={async () => {
            try { await undo(); toast({ title: t('mailActions.undone'), duration: 2500 }); } catch (e) { failToast(e); }
          }}>{t('mailActions.undo')}</ToastAction>
        ),
      });
    } catch (e) { failToast(e); }
  };

  const mailActions: MailActions = {
    onSnooze: setSnoozeMail,
    onUnsnooze: async m => { try { await snooze(m.id, null); setSelectedMail(null); } catch { toast({ title: t('mailReminders.error'), variant: 'destructive' }); } },
    onArchive: (m) => handleMove(m, 'archive'),
    onDelete: (m) => handleMove(m, 'trash'),
    onSpam: (m) => handleMove(m, 'spam'),
    onRestore: (m) => handleMove(m, 'inbox'),
    onToggleStar: handleToggleStar,
    onToggleRead: async (m) => { try { await setReadState(m.id, m.unread); } catch (e) { failToast(e); } },
    onSaveLabels: async (m, labels) => { try { await setLabels(m.id, labels); toast({ title: t('mailActions.labelsSaved') }); } catch { failToast(); } },
  };

  const handleBulkAction = async (ids: string[], action: BulkMailAction, label?: string): Promise<string[]> => {
    const byId = new Map(mails.map(mail=>[mail.id,mail]));
    const result = await runBulkMailAction(ids, async id => {
      const mail = byId.get(id);
      if (!mail) throw new Error('missing');
      if (['archive','trash','spam','inbox'].includes(action)) await moveToFolder([id], action as 'archive'|'trash'|'spam'|'inbox');
      else if (action === 'read' || action === 'unread') await setReadState(id, action === 'read');
      else if (action === 'star') await setStarred(id, true);
      else if (action === 'label' && label) await setLabels(id, [...new Set([...mail.labels,label])]);
    });
    if (selectedMail && result.succeeded.includes(selectedMail.id) && ['archive','trash','spam','inbox'].includes(action)) setSelectedMail(null);
    await refetchEmails();
    toast({title:result.failed.length ? t('mailActions.mailboxFailed') : t('inboxControls.done'), description:result.failed.length ? t('inboxControls.partial',{count:result.failed.length}) : undefined, variant:result.failed.length ? 'destructive' : 'default'});
    return result.failed;
  };
  const onShortcut = (command: InboxCommand) => {
    const items = displayedMailsRef.current;
    const focus = items.find(mail=>mail.id === focusedMailId) || items.find(mail=>mail.id === selectedMail?.id) || items[0];
    const mail = focus || (selectedMail ? (mails.find(item=>item.id===selectedMail.id) || selectedMail) : undefined);
    if (command === 'next' || command === 'previous') {
      const index = focus ? items.findIndex(item=>item.id===focus.id) : -1;
      const next = items[Math.max(0,Math.min(items.length-1,index+(command==='next'?1:-1)))];
      if(next) setFocusedMailId(next.id);
    } else if(command==='open' && focus) {setComposeRequest(undefined);handleMailSelect(focus);}
    else if(command==='back') {setSelectedMail(null);hasAutoSelectedRef.current=true;}
    else if(command==='new') {setDraftMail(null);setComposeOpen(true);}
    else if(command==='search') window.dispatchEvent(new Event('servio-mail-search'));
    else if(command==='help') setShowShortcuts(true);
    else if(mail && command==='snooze' && ['inbox','archive','snoozed'].includes(mail.folder || 'inbox')) setSnoozeMail(mail);
    else if(mail && ['reply','replyAll','forward'].includes(command)) {
      if(mail.folder==='drafts' || mail.folder==='scheduled') return;
      if(command==='replyAll' && !canReplyAll(mail,connections.map(connection=>connection.email_address))) return;
      handleMailSelect(mail);
      setComposeRequest({id:mail.id,mode:command as ComposeMode,nonce:Date.now()});
    } else if(mail && command==='archive') void handleMove(mail,'archive');
    else if(mail && command==='trash') void handleMove(mail,'trash');
    else if(mail && command==='star') void handleToggleStar(mail);
    else if(mail && command==='unread') void setReadState(mail.id,false).catch(failToast);
  };
  useInboxShortcuts(shortcutPrefs.enabled, composeOpen || showShortcuts || !!snoozeMail, onShortcut);

  // Altijd de actuele versie van de geselecteerde mail tonen (ster/gelezen live).
  const currentMail = selectedMail ? (mails.find(m => m.id === selectedMail.id) ?? selectedMail) : null;

  const handleViewChange = (v: MailView) => {
    setView(v);
    setFocusedMailId(undefined);
    displayedMailsRef.current = [];
    setSelectedMail(null);
    hasAutoSelectedRef.current = true;
  };

  const folderToolbar = view === 'trash' ? (
    <div className="px-4 py-2.5 border-b border-border/60 bg-secondary/30 flex items-center gap-2">
      <p className="text-[12px] text-muted-foreground flex-1">{t('mailActions.trashNote')}</p>
      <Button size="sm" variant="outline" className="text-destructive min-h-11 sm:min-h-9" disabled={!counts?.trash} onClick={() => setEmptyTrashOpen(true)}>
        {t('mailActions.emptyTrash')}
      </Button>
    </div>
  ) : null;

  const handleFilterChange = (f: string) => {
    setFilter(f);
  };

  const hasAutoSelectedRef = useRef(false);
  useEffect(() => {
    if (mails.length > 0 && !selectedMail && !hasAutoSelectedRef.current) {
      hasAutoSelectedRef.current = true;
      // Only auto-select on desktop; mobile shows list first
      if (window.matchMedia('(min-width: 768px)').matches) {
        const lastId = localStorage.getItem('servio_inbox_last_email');
        const restored = lastId ? mails.find(m => m.id === lastId) : null;
        const candidate = restored || mails[0];
        if (candidate.folder !== 'drafts') setSelectedMail(candidate);
      }
    }
  }, [mails, selectedMail]);

  const isLoading = connectionsLoading || emailsLoading;

  return (
    <div className="h-full bg-background flex flex-col overflow-hidden">
      <Helmet>
        <title>Inbox – Servio</title>
        <meta name="description" content="Je AI-gestuurde Servio inbox: e-mails categoriseren, beantwoorden en prioriteren." />
        <meta name="robots" content="noindex, nofollow" />
        <link rel="canonical" href="https://getservio.co/app" />
        <meta property="og:title" content="Inbox – Servio" />
        <meta property="og:url" content="https://getservio.co/app" />
      </Helmet>
      <Header user={user} onLogout={signOut} />
      <RateLimitBanner />
      <SyncErrorBanner connections={connections} onRetry={async () => { await syncEmails(); await refetchConnections(); }} />

      
      <div className="flex-1 flex min-h-0 min-w-0 w-full overflow-x-hidden">
        <Sidebar />
        
        <div className="flex-1 flex flex-col min-h-0 min-w-0 w-full">
          <div className="flex items-center border-b border-border min-w-0 w-full">
            <div className="pl-2 sm:pl-4 flex items-center gap-2 shrink-0">
              <Button onClick={() => setComposeOpen(true)} size="sm" className="gap-2">
                <PenSquare className="h-4 w-4" />
                <span className="hidden sm:inline">{t('ui.newEmail')}</span>
              </Button>
              {'Notification' in window && Notification.permission === 'default' && (
                <Button variant="ghost" size="sm" onClick={()=>navigate('/settings#settings-mail')} title={t('mailPrefs.notifications')} aria-label={t('mailPrefs.notifications')}>
                  <Bell className="h-4 w-4" />
                </Button>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <Topbar
                searchValue={searchQuery}
                mailView={view}
                onSavedView={(query,folder)=>{setView(folder as MailView);setFilter('all');handleSearchChange(query);}}
                onSearchChange={handleSearchChange}
                onFilterChange={handleFilterChange}
                connections={connections}
                selectedConnectionId={selectedConnectionId}
                onConnectionChange={setSelectedConnectionId}
              />
            </div>
            {hasConnections && (
              <div className="pr-2 sm:pr-4 flex items-center gap-1 shrink-0">
                <Button variant="outline" size="sm" onClick={handleSync} disabled={isSyncing}>
                  {isSyncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  <span className="ml-2 hidden sm:inline">Sync</span>
                </Button>
                <HelpTooltip
                  tipKey="inbox-sync"
                  title="Synchroniseren"
                  text="Haalt nieuwe emails op uit je gekoppelde mailbox. Dit gebeurt ook automatisch elke paar minuten."
                />
              </div>
            )}
          </div>

          {searchError && <div role="alert" className="p-3 text-sm text-destructive">{searchError}<Button variant="ghost" onClick={()=>void refetchEmails()}>{t('mailSearch.retry')}</Button></div>}
          {isLoading ? (
            <div className="flex-1 flex">
              <div className="w-[340px] min-w-[340px] border-r border-border bg-card">
                <div className="p-6 border-b border-border bg-secondary/30">
                  <div className="h-6 w-40 bg-muted rounded animate-pulse mb-2" />
                  <div className="h-4 w-56 bg-muted/60 rounded animate-pulse" />
                </div>
                <div className="divide-y divide-border">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="p-5 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-muted animate-pulse" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-3 w-24 bg-muted rounded animate-pulse" />
                          <div className="h-2.5 w-16 bg-muted/60 rounded animate-pulse" />
                        </div>
                      </div>
                      <div className="h-3.5 w-3/4 bg-muted rounded animate-pulse" />
                      <div className="h-3 w-full bg-muted/60 rounded animate-pulse" />
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex-1 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            </div>
          ) : !hasConnections ? (
            <div className="flex-1 min-w-0 w-full flex items-center justify-center p-4 sm:p-8">
              <div className="text-center w-full max-w-md mx-auto px-2 break-words">
                <div className="p-6 bg-primary/10 rounded-full w-24 h-24 mx-auto mb-6 flex items-center justify-center">
                  <Mail className="h-12 w-12 text-primary" />
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-3">{t('ui.connectMailboxTitle')}</h2>
                <p className="text-muted-foreground mb-6">{t('ui.connectMailboxDesc')}</p>
                <Button size="lg" className="max-w-full whitespace-normal h-auto min-h-11" onClick={() => window.location.href = '/mailbox-setup'}>
                  <Mail className="h-5 w-5 mr-2 shrink-0" /> {t('ui.connectMailboxButton')}
                </Button>
              </div>
            </div>
          ) : mails.length === 0 && view === 'inbox' && !searchQuery ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center max-w-md">
                <div className="p-6 bg-secondary/30 rounded-full w-24 h-24 mx-auto mb-6 flex items-center justify-center">
                  <Sparkles className="h-12 w-12 text-muted-foreground" />
                </div>
                <h2 className="text-2xl font-bold text-foreground mb-3">Geen emails gevonden</h2>
                <p className="text-muted-foreground mb-6">Klik op sync om emails op te halen.</p>
                <Button onClick={handleSync} disabled={isSyncing}>
                  {isSyncing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                  Emails ophalen
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex overflow-hidden">
              {/* Desktop */}
              <div className="hidden md:flex flex-1">
                <FolderNav view={view} counts={counts} onChange={handleViewChange} />
                <div className="relative flex shrink-0 flex-col border-r border-border/60" style={{ width: mailListWidth }}>
                  {folderToolbar}
                  {/* Priority Inbox - top 3 urgent unread */}
                  {(() => {
                    const priority = visibleMails
                      .filter(m => m.unread && (m.aiUrgency === 'Hoog' || m.customerSentiment === 'unhappy'))
                      .slice(0, 3);
                    if (view !== 'inbox' || priority.length === 0) return null;
                    return (
                      <div className="border-b border-border bg-destructive/5 px-3 py-2">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-xs">⚡</span>
                          <span className="text-xs font-semibold text-destructive uppercase tracking-wide">Prioriteit inbox</span>
                          <span className="text-xs text-muted-foreground">({priority.length})</span>
                        </div>
                        <div className="space-y-1">
                          {priority.map(m => (
                            <button
                              key={m.id}
                              onClick={() => handleMailSelect(m)}
                              className={`w-full text-left px-2 py-1.5 rounded text-xs hover:bg-background transition ${selectedMail?.id === m.id ? 'bg-background' : ''}`}
                            >
                              <div className="flex items-center gap-2">
                                {m.customerSentiment === 'unhappy' && <span className="text-xs">🔴</span>}
                                <span className="font-medium truncate flex-1">{m.from}</span>
                              </div>
                              <div className="text-muted-foreground truncate text-[11px]">{m.subject}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                  <div className="flex-1 overflow-hidden">
                    <MailList serverSearch totalCount={view==='inbox'?counts?.inbox_total:counts?.[view]} hasMore={hasMore} loadingMore={isLoadingMore} onLoadMore={()=>void loadMore()} title={t(`mailFolders.${view}`)} mails={visibleMails} selectedMailId={selectedMail?.id} onSelectMail={handleMailSelect} searchQuery={searchQuery} filter={filter} className="h-full"
                      onMarkAsRead={(ids) => markMultipleAsRead(ids).catch(failToast)} onMarkAsUnread={(ids) => markMultipleAsUnread(ids).catch(failToast)} onDeleteMultiple={deleteMultiple} onToggleStar={handleToggleStar} onBulkAction={handleBulkAction} onDisplayedMails={onDisplayedMails} focusedMailId={focusedMailId} />
                  </div>
                  <div
                    role="separator"
                    aria-label={t('mailServio.resizeList')}
                    aria-orientation="vertical"
                    aria-valuemin={260}
                    aria-valuemax={420}
                    aria-valuenow={mailListWidth}
                    tabIndex={0}
                    className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none focus-visible:bg-primary/20"
                    onPointerDown={startListResize}
                    onPointerMove={resizeList}
                    onPointerUp={stopListResize}
                    onPointerCancel={stopListResize}
                    onKeyDown={resizeListWithKeyboard}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <Suspense fallback={<div className="h-full bg-card flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
                    {isDesktop && <MailDetail mail={currentMail} className="h-full" actions={mailActions} connections={connections} onDraftSaved={refetchEmails} composeRequest={composeRequest} />}
                  </Suspense>
                </div>
              </div>
              {/* Mobile */}
              <div className="md:hidden flex-1 flex flex-col overflow-hidden">
                {selectedMail ? (
                  <div className="flex-1 flex flex-col min-w-0">
                    <div className="p-3 border-b border-border flex items-center justify-between gap-2">
                      <Button variant="ghost" className="min-h-11" onClick={() => setSelectedMail(null)}>← {t('mailServio.back')}</Button>
                      {hasConnections && (
                        <Button variant="outline" size="sm" onClick={handleSync} disabled={isSyncing}>
                          {isSyncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                        </Button>
                      )}
                    </div>
                    <Suspense fallback={<div className="h-full bg-card flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
                      {!isDesktop && <MailDetail mail={currentMail} className="flex-1 min-w-0" actions={mailActions} connections={connections} onDraftSaved={refetchEmails} composeRequest={composeRequest} />}
                    </Suspense>
                  </div>
                ) : (
                  <>
                    <FolderSelect view={view} counts={counts} onChange={handleViewChange} />
                    {folderToolbar}
                    {hasConnections && (
                      <div className="p-3 border-b border-border flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground">Inbox</span>
                        <Button variant="outline" size="sm" onClick={handleSync} disabled={isSyncing} className="gap-2">
                          {isSyncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                          <span>Sync</span>
                        </Button>
                      </div>
                    )}
                    <MailList serverSearch totalCount={view==='inbox'?counts?.inbox_total:counts?.[view]} hasMore={hasMore} loadingMore={isLoadingMore} onLoadMore={()=>void loadMore()} title={t(`mailFolders.${view}`)} mails={visibleMails} selectedMailId={selectedMail?.id} onSelectMail={handleMailSelect} searchQuery={searchQuery} filter={filter} className="flex-1"
                      onMarkAsRead={(ids) => markMultipleAsRead(ids).catch(failToast)} onMarkAsUnread={(ids) => markMultipleAsUnread(ids).catch(failToast)} onDeleteMultiple={deleteMultiple} onToggleStar={handleToggleStar} onBulkAction={handleBulkAction} onDisplayedMails={onDisplayedMails} focusedMailId={focusedMailId} />
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <SnoozeDialog key={snoozeMail?.id || 'closed'} open={!!snoozeMail} onOpenChange={open => { if (!open) setSnoozeMail(null); }} onSnooze={async until => { if (!snoozeMail) return; await snooze(snoozeMail.id, until); setSelectedMail(null); toast({ title: t('mailReminders.saved') }); }} />
      <ConfirmDialog
        open={emptyTrashOpen}
        onOpenChange={setEmptyTrashOpen}
        title={t('mailActions.emptyTrashTitle')}
        description={t('mailActions.emptyTrashDesc')}
        confirmLabel={t('mailActions.emptyTrash')}
        cancelLabel={t('mailActions.cancel')}
        variant="destructive"
        onConfirm={async () => {
          try { await emptyTrash(); setSelectedMail(null); toast({ title: t('mailActions.trashEmptied') }); }
          catch (e) { failToast(e); }
          setEmptyTrashOpen(false);
        }}
      />

      {selectedMail?.folder==='scheduled' && <Dialog open onOpenChange={open=>{if(!open)setSelectedMail(null);}}><DialogContent><DialogHeader><DialogTitle>{selectedMail.subject}</DialogTitle></DialogHeader><p>{t('mailSchedule.plannedFor',{date:new Date(selectedMail.sendAt || selectedMail.receivedAt).toLocaleString(i18n.language)})}</p>{selectedMail.sendError && <p role="alert" className="text-destructive">{t('mailSchedule.failed')}</p>}<div className="flex flex-wrap gap-2"><Button onClick={()=>{void scheduledAction(selectedMail,'cancel',true);setSelectedMail(null);}}>{t('mailSchedule.edit')}</Button><Button onClick={()=>{void scheduledAction(selectedMail,'now');setSelectedMail(null);}}>{t('mailSchedule.now')}</Button><Button variant="outline" onClick={()=>{void scheduledAction(selectedMail,'cancel');setSelectedMail(null);}}>{t('mailSchedule.cancel')}</Button></div></DialogContent></Dialog>}
      <ComposeEmail open={composeOpen} onOpenChange={open => { setComposeOpen(open); if (!open) setDraftMail(null); }} hasConnection={hasConnections} connections={connections} draftId={draftMail?.id} initialDraft={draftMail?.draftData} onSaved={refetchEmails} />

      {/* Keyboard shortcuts dialog */}
      <Dialog open={showShortcuts} onOpenChange={setShowShortcuts}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('inboxControls.shortcuts')}</DialogTitle></DialogHeader>
          <div className="space-y-2">
            {Object.entries(INBOX_KEYS).map(([key,command]) => ({key:key==='U'?'Shift+u':key,desc:t(`inboxControls.${command}`)})).map((s, i) => (
              <div key={i} className="flex items-center justify-between text-sm py-1">
                <span className="text-muted-foreground">{s.desc}</span>
                <kbd className="px-2 py-1 bg-muted rounded text-xs font-mono">{s.key}</kbd>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
};

export default Inbox;
