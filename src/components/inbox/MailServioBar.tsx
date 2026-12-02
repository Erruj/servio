import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Sparkles, ChevronDown, ChevronUp, MoreHorizontal, Archive, FileText, Clock,
  UserPlus, UserRound, Receipt, CreditCard, Check, Brain, RefreshCw,
} from 'lucide-react';
import type { AnalysisResult, Category, MailItem, Urgency } from '@/types';
import type { MailActions } from '@/components/MailDetail';
import type { useMailCommercial } from '@/hooks/useMailCommercial';
import { useAuth } from '@/components/AuthProvider';
import { getDirectServioActions, getMailServioPresentation, type ServioAction } from '@/lib/mail-servio';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UnsubscribeSender } from '@/components/inbox/UnsubscribeSender';
import { cn } from '@/lib/utils';

const CATEGORIES = ['Klant', 'Vraag', 'Klacht', 'Factuur', 'Offerte', 'Technisch', 'Intern', 'Nieuwsbrief', 'Retour', 'Overig'];
const URGENCIES = ['Laag', 'Normaal', 'Hoog'];

interface Props {
  mail: MailItem;
  analysis: AnalysisResult | null;
  threadSummary: string | null;
  threadMessageCount: number;
  isSummarizing: boolean;
  isAnalyzing: boolean;
  commercial: ReturnType<typeof useMailCommercial>;
  actions?: MailActions;
  ownAddresses: string[];
  onAnalyze: () => void;
  onRefreshSummary: () => void;
  onCategoryChange: (category: string) => void;
  onUrgencyChange: (urgency: string) => void;
  onOpenDocuments: () => void;
  onChanged?: () => void;
}

export function MailServioBar({
  mail, analysis, threadSummary, threadMessageCount, isSummarizing, isAnalyzing,
  commercial, actions, ownAddresses, onAnalyze, onRefreshSummary, onCategoryChange,
  onUrgencyChange, onOpenDocuments, onChanged,
}: Props) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
  const storageKey = `servio_mail_servio_collapsed_${user?.id || 'anonymous'}_${mobile ? 'mobile' : 'desktop'}`;
  const [collapsed, setCollapsed] = useState(mobile);
  const [summaryExpanded, setSummaryExpanded] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    setCollapsed(saved === null ? mobile : saved === 'true');
  }, [storageKey, mobile]);
  useEffect(() => setSummaryExpanded(false), [mail.id]);

  const presentation = useMemo(() => getMailServioPresentation(mail, ownAddresses), [mail, ownAddresses]);
  const direct = getDirectServioActions(presentation, {
    hasCustomer: !!commercial.customerId,
    hasMatchingInvoice: !!commercial.matchingInvoice,
  });
  const summary = analysis?.summary || threadSummary || '';
  const category = analysis?.category || mail.aiCategory || '';
  const urgency = analysis?.urgency || mail.aiUrgency || '';

  const toggleCollapsed = () => {
    setCollapsed(value => {
      localStorage.setItem(storageKey, String(!value));
      return !value;
    });
  };

  const runAction = (action: ServioAction) => {
    if (action === 'archive') actions?.onArchive(mail);
    if (action === 'quote') void commercial.start('quote');
    if (action === 'createCustomer') commercial.requestCustomer();
    if (action === 'document') onOpenDocuments();
    if (action === 'payment') void commercial.checkPayment();
    if (action === 'markPaid') void commercial.markPaid();
    if (action === 'time') void commercial.start('time');
  };

  const actionLabel = (action: ServioAction) => {
    if (action === 'unsubscribe') return t('mailServio.unsubscribe');
    if (action === 'archive') return t('mailServio.archive');
    if (action === 'quote') return t('mailCommercial.quote');
    if (action === 'createCustomer') return t('mailBusiness.create');
    if (action === 'document') return t('mailServio.documents');
    if (action === 'payment') return t('mailCommercial.payment');
    if (action === 'markPaid') return t('mailCommercial.paidQuestion', { number: commercial.matchingInvoice?.invoice_number || commercial.matchingInvoice?.id || '' });
    if (action === 'time') return t('mailCommercial.time');
    return t('mailServio.viewCustomer');
  };

  const renderAction = (action: ServioAction) => {
    if (action === 'unsubscribe') return <UnsubscribeSender key={action} mail={mail} compact onChanged={onChanged} />;
    if (action === 'customer' && commercial.customerId) return (
      <Button key={action} asChild variant="outline" className="min-h-11 gap-2">
        <Link to={`/administration/customers?customer=${commercial.customerId}`}><UserRound className="h-4 w-4" />{actionLabel(action)}</Link>
      </Button>
    );
    const Icon = action === 'archive' ? Archive : action === 'quote' ? FileText : action === 'createCustomer' ? UserPlus : action === 'document' ? Receipt : action === 'payment' ? CreditCard : action === 'markPaid' ? Check : Clock;
    return (
      <Button key={action} variant="outline" className="min-h-11 max-w-full gap-2 whitespace-normal text-left" disabled={!['archive','document'].includes(action) && (commercial.busy || commercial.customerLoading)} onClick={() => runAction(action)}>
        <Icon className="h-4 w-4 shrink-0" /><span className="truncate">{actionLabel(action)}</span>
      </Button>
    );
  };

  const adminItems: ServioAction[] = [
    ...(!presentation.restrictedSender ? ['quote' as const, 'time' as const] : []),
    ...((presentation.documentCandidate || mail.attachments?.length) ? ['document' as const] : []),
    ...(presentation.paymentCandidate ? ['payment' as const] : []),
    ...(commercial.matchingInvoice ? ['markPaid' as const] : []),
  ];

  return (
    <section aria-label={t('mailServio.servio')} className="mx-4 my-2 rounded-[10px] border border-border/50 bg-muted/40 sm:mx-6">
      {collapsed ? (
        <div className="flex h-11 items-center gap-2 px-2">
          <Sparkles className="h-4 w-4 shrink-0 text-primary" />
          {category && <span className="max-w-32 truncate rounded-md bg-secondary px-2 py-1 text-xs">{category}</span>}
          {urgency && <span className="max-w-24 truncate rounded-md bg-secondary px-2 py-1 text-xs">{urgency}</span>}
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{summary || t('mailServio.pending')}</span>
          <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={t('mailServio.expand')} aria-expanded={false} onClick={toggleCollapsed}><ChevronDown className="h-4 w-4" /></Button>
        </div>
      ) : (
        <div className="p-1.5">
          <div className="flex min-h-11 flex-wrap items-center gap-1.5">
            <Sparkles className="mx-1 h-4 w-4 shrink-0 text-primary" />
            <Select value={category || undefined} onValueChange={onCategoryChange}>
              <SelectTrigger aria-label={t('mailServio.noCategory')} className="h-8 w-auto max-w-36 gap-1 border-0 bg-secondary px-2 text-xs shadow-none"><SelectValue placeholder={t('mailServio.noCategory')} /></SelectTrigger>
              <SelectContent>{CATEGORIES.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={urgency || undefined} onValueChange={onUrgencyChange}>
              <SelectTrigger aria-label={t('mailServio.noUrgency')} className="h-8 w-auto max-w-28 gap-1 border-0 bg-secondary px-2 text-xs shadow-none"><SelectValue placeholder={t('mailServio.noUrgency')} /></SelectTrigger>
              <SelectContent>{URGENCIES.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
            </Select>
            <div className="min-w-32 flex-1">
              {isSummarizing || isAnalyzing ? <Skeleton className="h-4 w-full max-w-md" /> : summary ? (
                <Button variant="ghost" className="h-8 w-full min-w-0 justify-start px-2 text-xs font-normal" aria-expanded={summaryExpanded} onClick={() => setSummaryExpanded(value => !value)}>
                  <span className="truncate">{summary}</span>{summaryExpanded ? <ChevronUp className="ml-1 h-3.5 w-3.5" /> : <ChevronDown className="ml-1 h-3.5 w-3.5" />}
                </Button>
              ) : <Button variant="link" className="h-8 px-2 text-xs" onClick={onAnalyze}>{t('mailServio.summarize')}</Button>}
            </div>
            <div className="flex max-w-full flex-wrap items-center gap-1.5">{direct.map(renderAction)}</div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-11 w-11" aria-label={t('mailServio.moreActions')}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72 max-w-[calc(100vw-2rem)]">
                {adminItems.length > 0 && <DropdownMenuLabel>{t('mailServio.administration')}</DropdownMenuLabel>}
                {adminItems.map(action => <DropdownMenuItem key={action} onSelect={() => runAction(action)}>{actionLabel(action)}</DropdownMenuItem>)}
                {!presentation.restrictedSender && <>
                  <DropdownMenuSeparator /><DropdownMenuLabel>{t('mailServio.customerGroup')}</DropdownMenuLabel>
                  {commercial.customerId ? <DropdownMenuItem asChild><Link to={`/administration/customers?customer=${commercial.customerId}`}><UserRound className="mr-2 h-4 w-4" />{t('mailServio.viewCustomer')}</Link></DropdownMenuItem> : <DropdownMenuItem onSelect={() => commercial.requestCustomer()}><UserPlus className="mr-2 h-4 w-4" />{t('mailBusiness.create')}</DropdownMenuItem>}
                </>}
                <DropdownMenuSeparator /><DropdownMenuLabel>{t('mailServio.aiGroup')}</DropdownMenuLabel>
                <DropdownMenuItem onSelect={onAnalyze}><Brain className="mr-2 h-4 w-4" />{t('mailServio.summarize')}</DropdownMenuItem>
                <DropdownMenuItem onSelect={onRefreshSummary} disabled={isSummarizing}><RefreshCw className={cn('mr-2 h-4 w-4', isSummarizing && 'animate-spin')} />{t('mailServio.reanalyze')}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={t('mailServio.collapse')} aria-expanded onClick={toggleCollapsed}><ChevronUp className="h-4 w-4" /></Button>
          </div>
          {summaryExpanded && summary && <p className="border-t border-border/50 px-3 py-2 text-sm leading-relaxed text-foreground">{threadMessageCount > 1 ? <span className="sr-only">{t('mailServio.summaryMessages', { count: threadMessageCount })}</span> : null}{summary}</p>}
        </div>
      )}
    </section>
  );
}
