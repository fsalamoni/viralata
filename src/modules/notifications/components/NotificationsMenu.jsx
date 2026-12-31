/** Sino do cabeçalho: os avisos da pessoa. Tocar num deles marca como lido e abre a tela dele. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import * as Popover from '@radix-ui/react-popover';
import {
  Bell, Building2, CalendarDays, Check, CheckCheck, Heart, Megaphone, MessageCircle, MessagesSquare, PawPrint, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { useFeatureFlag, usePlatformSettings } from '@/core/lib/FeatureFlagsContext';
import { cn } from '@/core/lib/utils';
import {
  NOTIFICATION_ACTION_KIND, NOTIFICATION_ACTION_STATE, NOTIFICATION_TYPE as T,
  resolveNotificationTarget, updateNotificationActionState,
} from '@/core/services/notificationService';
import { formatRelativeTime } from '@/core/utils/time';
import { useNotifications } from '@/modules/notifications/hooks/useNotifications';
import { useRespondClubInviteFromNotification } from '@/modules/organizations/hooks/useClubs';

const ICONS = {
  [T.ADMIN_BROADCAST]: Megaphone,
  [T.CHAT_MESSAGE]: MessageCircle,
  [T.CHAT_INVITE]: MessageCircle,
  [T.ADOPTION_INTEREST]: Heart,
  [T.ADOPTION_MATCH]: Heart,
  [T.ADOPTION_REJECTED]: Heart,
  [T.ADOPTION_COMPLETED]: Heart,
  [T.PET_STATUS_CHANGED]: PawPrint,
  [T.PET_RADAR_MATCH]: PawPrint,
  [T.CLUB_INVITE]: Building2,
  [T.CLUB_INVITE_ACCEPTED]: Building2,
  [T.CLUB_JOIN_REQUEST]: Building2,
  [T.CLUB_JOIN_APPROVED]: Building2,
  [T.CLUB_JOIN_REJECTED]: Building2,
  [T.CLUB_EVENT_PUBLISHED]: CalendarDays,
  [T.EVENT_INVITE]: CalendarDays,
  [T.FORUM_REPLY]: MessagesSquare,
  [T.FORUM_MENTION]: MessagesSquare,
};

/** Convite para a equipe ainda sem resposta: dá para responder sem sair daqui. */
const isOpenInvite = (n) => (
  n.action_kind === NOTIFICATION_ACTION_KIND.CLUB_INVITE
  && n.action_state === NOTIFICATION_ACTION_STATE.PENDING
  && Boolean(n.action_ref?.clubId)
);

function NoticeBody({ notice }) {
  const Icon = ICONS[notice.type] || Bell;
  return (
    <>
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', notice.read ? 'bg-secondary text-muted-foreground' : 'bg-primary/15 text-primary')}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 break-words">
        <span className={cn('block text-sm text-foreground', notice.read ? 'font-medium' : 'font-bold')}>
          {notice.title}
          {!notice.read && <span className="sr-only"> (novo)</span>}
        </span>
        {notice.message && <span className="mt-0.5 line-clamp-3 text-[13px] leading-snug text-muted-foreground">{notice.message}</span>}
        <span className="mt-1 block text-xs text-muted-foreground">
          {notice.created_at ? formatRelativeTime(notice.created_at) : 'agora'}
        </span>
      </span>
    </>
  );
}

function InviteNotice({ notice }) {
  const respond = useRespondClubInviteFromNotification();
  const answer = async (decision) => {
    try {
      const { resolved } = await respond.mutateAsync({ clubId: notice.action_ref.clubId, decision });
      const state = !resolved ? 'EXPIRED' : decision === 'accept' ? 'ACCEPTED' : 'DECLINED';
      await updateNotificationActionState(notice.id, NOTIFICATION_ACTION_STATE[state]).catch(() => {});
      if (!resolved) toast.info('Este convite não está mais disponível.');
      else toast.success(decision === 'accept' ? 'Pronto, você faz parte da equipe.' : 'Convite recusado.');
    } catch {
      toast.error('Não foi possível responder ao convite. Tente de novo.');
    }
  };
  return (
    <div className="flex gap-3 px-4 py-3">
      <NoticeBody notice={notice} />
      <div className="flex shrink-0 flex-col gap-2">
        <Button size="sm" disabled={respond.isPending} onClick={() => answer('accept')}>
          <Check className="h-4 w-4" aria-hidden="true" /> Aceitar
        </Button>
        <Button size="sm" variant="outline" disabled={respond.isPending} onClick={() => answer('decline')}>
          <X className="h-4 w-4" aria-hidden="true" /> Recusar
        </Button>
      </div>
    </div>
  );
}

export default function NotificationsMenu() {
  const { notifications, unreadCount, isError, markAsRead, markAllAsRead } = useNotifications();
  const { settings } = usePlatformSettings();
  const canAnswerHere = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_ACTIONABLE_NOTIFICATIONS_V1);
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? notifications : notifications.slice(0, settings.operational_limits.notifications_dropdown_limit);

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unreadCount ? `Avisos, ${unreadCount} sem ler` : 'Avisos'}>
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground" aria-hidden="true">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={8}
          aria-label="Avisos"
          className="z-50 flex max-h-[min(36rem,var(--radix-popover-content-available-height))] w-[min(24rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0"
        >
          <div className="flex min-h-12 items-center justify-between gap-2 border-b border-border py-1 pl-4 pr-1.5">
            <h2 className="text-sm font-bold">Avisos</h2>
            {unreadCount > 0 && (
              <Button size="sm" variant="ghost" className="text-primary" onClick={() => markAllAsRead().catch(() => toast.error('Não foi possível marcar. Tente de novo.'))}>
                <CheckCheck className="h-4 w-4" aria-hidden="true" /> Marcar tudo como lido
              </Button>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {isError && <ErrorState className="m-4" title="Não foi possível carregar os avisos" description="Confira a internet e abra de novo." />}
            {!isError && notifications.length === 0 && (
              <EmptyState icon={Bell} title="Nenhum aviso" description="Respostas de abrigos, mensagens e convites aparecem aqui." />
            )}
            <ul className="divide-y divide-border/60">
              {shown.map((notice) => (
                <li key={notice.id} className={cn(!notice.read && 'bg-primary/5')}>
                  {canAnswerHere && isOpenInvite(notice) ? <InviteNotice notice={notice} /> : (
                    <Popover.Close asChild>
                      <Link
                        to={resolveNotificationTarget(notice)}
                        onClick={() => { if (!notice.read) markAsRead(notice.id).catch(() => {}); }}
                        className="flex gap-3 px-4 py-3 transition-colors hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none"
                      >
                        <NoticeBody notice={notice} />
                      </Link>
                    </Popover.Close>
                  )}
                </li>
              ))}
            </ul>
            {shown.length < notifications.length && (
              <Button variant="ghost" className="w-full rounded-none text-primary" onClick={() => setShowAll(true)}>Ver os mais antigos</Button>
            )}
          </div>
          <Popover.Close asChild>
            <Link to="/preferencias#avisos" className="border-t border-border px-4 py-3 text-center text-sm font-medium text-primary hover:underline">
              Escolher o que também chega fora do app
            </Link>
          </Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
