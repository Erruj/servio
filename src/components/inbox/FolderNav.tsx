import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Inbox, Star, FileText, Send, Archive, ShieldAlert, Trash2, Clock, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { FolderCounts, MailView } from '@/hooks/useEmailConnections';
import { useAuth } from '@/components/AuthProvider';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export const MAIL_VIEWS: { id: MailView; icon: typeof Inbox }[] = [
  { id: 'inbox', icon: Inbox },
  { id: 'starred', icon: Star },
  { id: 'drafts', icon: FileText },
  { id: 'scheduled', icon: Clock },
  { id: 'snoozed', icon: Clock },
  { id: 'sent', icon: Send },
  { id: 'archive', icon: Archive },
  { id: 'spam', icon: ShieldAlert },
  { id: 'trash', icon: Trash2 },
];

interface Props {
  view: MailView;
  counts: FolderCounts | null;
  onChange: (view: MailView) => void;
}

export function FolderNav({ view, counts, onChange }: Props) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const storageKey = `servio_folder_nav_collapsed_${user?.id || 'anonymous'}`;
  const [collapsed, setCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 1440);
  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    setCollapsed(saved === null ? window.innerWidth <= 1440 : saved === 'true');
  }, [storageKey]);
  const toggle = () => setCollapsed(value => {
    localStorage.setItem(storageKey, String(!value));
    return !value;
  });

  return (
    <TooltipProvider delayDuration={250}>
      <nav aria-label={t('mailFolders.label')} className={cn('shrink-0 space-y-0.5 overflow-y-auto border-r border-border/60 bg-card p-1.5 transition-[width] duration-200 motion-reduce:transition-none', collapsed ? 'w-14 min-w-14' : 'w-52 min-w-52')}>
        <Tooltip>
          <TooltipTrigger asChild><Button variant="ghost" size="icon" className="mb-1 h-11 w-11" aria-label={t(collapsed ? 'mailServio.expandFolders' : 'mailServio.collapseFolders')} onClick={toggle}>{collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}</Button></TooltipTrigger>
          <TooltipContent side="right">{t(collapsed ? 'mailServio.expandFolders' : 'mailServio.collapseFolders')}</TooltipContent>
        </Tooltip>
        {MAIL_VIEWS.map(({ id, icon: Icon }) => {
          const active = id === view;
          const count = counts?.[id] ?? 0;
          const button = (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={active ? 'page' : undefined}
              aria-label={collapsed ? `${t(`mailFolders.${id}`)}${count ? ` (${count})` : ''}` : undefined}
              title={collapsed ? t(`mailFolders.${id}`) : undefined}
              className={cn(
                'relative flex min-h-11 w-full items-center gap-2.5 rounded-[10px] px-3 text-[13px] transition-colors duration-200',
                collapsed && 'justify-center px-0',
                active ? 'bg-primary/10 font-semibold text-primary' : 'text-foreground/80 hover:bg-secondary/60',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="flex-1 truncate text-left">{t(`mailFolders.${id}`)}</span>}
              {count > 0 && <span className={cn('rounded-full text-center text-[11px] tabular-nums', collapsed ? 'absolute right-0.5 top-0.5 min-w-4 px-1 text-[9px]' : 'min-w-5 px-1.5', active ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground')}>{count > 999 ? '999+' : count}</span>}
            </button>
          );
          return collapsed ? <Tooltip key={id}><TooltipTrigger asChild>{button}</TooltipTrigger><TooltipContent side="right">{t(`mailFolders.${id}`)}{count > 0 ? ` (${count})` : ''}</TooltipContent></Tooltip> : button;
        })}
      </nav>
    </TooltipProvider>
  );
}

export function FolderSelect({ view, counts, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <div className="px-3 pt-3">
      <select aria-label={t('mailFolders.label')} value={view} onChange={event => onChange(event.target.value as MailView)} className="h-11 w-full rounded-[10px] border border-input bg-background px-3 text-sm text-foreground">
        {MAIL_VIEWS.map(({ id }) => {
          const count = counts?.[id] ?? 0;
          return <option key={id} value={id}>{t(`mailFolders.${id}`)}{count > 0 ? ` (${count})` : ''}</option>;
        })}
      </select>
    </div>
  );
}
