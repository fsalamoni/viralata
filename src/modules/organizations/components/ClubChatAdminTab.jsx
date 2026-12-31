import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { MessageCircle } from 'lucide-react';
import { ErrorState } from '@/components/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { cn } from '@/core/lib/utils';
import { ConversationRow } from '@/modules/chat/components/ConversationList';
import ConversationView, { ConversationPane } from '@/modules/chat/components/ConversationView';
import { useReadNotices } from '@/modules/notifications/hooks/useNotifications';
import { useClubChatMessages, useClubChatThreads, useReplyAsClub } from '../hooks/useClubChat';
import { clubThreadLink, deleteClubChatMessage, setClubChatThreadStatus, updateClubChatMessage } from '../services/clubChatService';
import { CHAT_THREAD_STATUS } from '../domain/constants';

/** A pessoa escreveu por último e ninguém respondeu nem encerrou. */
const isWaiting = (t) => t.status !== CHAT_THREAD_STATUS.CLOSED && t.last_message_sender_id === t.user_id;

/**
 * Conversas do público com o abrigo, no painel. No computador, a lista fica ao
 * lado da conversa; no celular, uma coisa de cada vez.
 */
export default function ClubChatAdminTab({ club }) {
  const { data, isLoading, isError, refetch } = useClubChatThreads(club.id);
  const [params, setParams] = useSearchParams();
  const chosenId = params.get('conversa');
  const choose = (id) => setParams({ tab: 'chat', ...(id && { conversa: id }) }, { replace: true });
  const threads = data.filter((t) => t.last_message);
  const thread = threads.find((t) => t.id === chosenId);

  if (isError) return <ErrorState title="Não foi possível carregar as conversas" onRetry={refetch} />;
  if (isLoading) return <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>;
  if (threads.length === 0) {
    return (
      <EmptyState
        icon={MessageCircle}
        title="Nenhuma conversa ainda"
        description="Quando alguém escrever para o abrigo, a conversa aparece aqui para a equipe responder."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card lg:grid lg:h-[70dvh] lg:grid-cols-[20rem,1fr]">
      <ul className={cn('space-y-0.5 overflow-y-auto p-2 lg:border-r lg:border-border', thread && 'hidden lg:block')}>
        {threads.map((t) => (
          <li key={t.id}>
            <ConversationRow
              avatar={<UserAvatar name={t.user_name} photoUrl={t.user_photo} size="md" />}
              title={t.user_name}
              preview={t.last_message}
              at={t.last_message_at_ms}
              unread={isWaiting(t)}
              badge={isWaiting(t) ? <Badge>Responder</Badge> : t.status === CHAT_THREAD_STATUS.CLOSED && <Badge variant="outline">Encerrada</Badge>}
              selected={t.id === chosenId}
              onClick={() => choose(t.id)}
            />
          </li>
        ))}
      </ul>
      <ConversationPane open={Boolean(thread)}>
        {thread
          ? <Thread key={thread.id} thread={thread} onBack={() => choose(null)} />
          : <EmptyState icon={MessageCircle} title="Escolha uma conversa" className="m-auto" />}
      </ConversationPane>
    </div>
  );
}

function Thread({ thread, onBack }) {
  const { user } = useAuth();
  const messages = useClubChatMessages(thread.id);
  const reply = useReplyAsClub();
  useReadNotices(clubThreadLink(thread.club_id, thread.id));
  const closed = thread.status === CHAT_THREAD_STATUS.CLOSED;

  const toggle = () => setClubChatThreadStatus(thread.id, closed ? CHAT_THREAD_STATUS.OPEN : CHAT_THREAD_STATUS.CLOSED)
    .catch(() => toast.error('Não foi possível salvar. Tente de novo.'));

  return (
    <ConversationView
      title={thread.user_name}
      avatar={<UserAvatar name={thread.user_name} photoUrl={thread.user_photo} size="md" />}
      messages={messages}
      currentUserId={user?.uid}
      isOurs={(m) => m.sender_id !== thread.user_id}
      showAuthors
      onBack={onBack}
      onSend={(input) => reply(thread.id, input)}
      onEdit={(message, text) => updateClubChatMessage(thread.id, message, text)}
      onDelete={(message) => deleteClubChatMessage(thread.id, message)}
      actions={<Button size="sm" variant="ghost" className="shrink-0" onClick={toggle}>{closed ? 'Reabrir' : 'Encerrar'}</Button>}
    />
  );
}
