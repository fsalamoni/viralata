/** Uma conversa: a mensagem de quem abriu, a enquete e as respostas. */
import { ArrowLeft, MessageCircle, Trash2 } from 'lucide-react';
import { PostFiles, ago } from '@/components/PostCard';
import PostComments from '@/components/PostComments';
import { SocialShare } from '@/components/SocialShare';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { plural } from '@/core/utils/plural';
import { ReportButton } from '@/modules/reports/components/ReportButton';
import { QueryState, run } from '@/modules/shelter/components/operations/shared';
import {
  useAddReply, useDeleteReply, useDeleteThread, useReplies, useThread,
} from '../../hooks/useCommunityContent';
import Poll from './Poll';

export default function Thread({ threadId, community, access, joinButton, onClose }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const query = useThread(threadId);
  const replies = useReplies(threadId);
  const remove = useDeleteThread();
  const add = useAddReply(threadId);
  const removeReply = useDeleteReply(threadId);

  const back = (
    <Button variant="ghost" size="sm" className="-ml-2 text-muted-foreground" onClick={onClose}>
      <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Todas as conversas
    </Button>
  );

  return (
    <div className="space-y-4">
      {back}
      <QueryState queries={[query]} what="a conversa">
        {() => {
          const thread = query.data;
          if (thread?.community_id !== community.id) {
            return <EmptyState icon={MessageCircle} title="Conversa não encontrada" description="Ela pode ter sido excluída." />;
          }
          const mine = Boolean(user?.uid) && thread.author_id === user.uid;
          const canErase = mine || access.isAdmin;
          const erase = async () => {
            const ok = await confirm({ title: 'Excluir a conversa?', description: 'As respostas somem junto.', confirmLabel: 'Excluir', destructive: true });
            if (ok && await run(remove, threadId, 'Conversa excluída.')) onClose();
          };
          return (
            <>
              <article className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
                <header className="flex items-center gap-3">
                  <UserAvatar name={thread.author_name} photoUrl={thread.author_photo} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{thread.author_name}</p>
                    <p className="text-xs text-muted-foreground">{ago(thread.created_at)}</p>
                  </div>
                  <SocialShare variant="icon" path={`/comunidade/${community.id}?tab=forum&topico=${threadId}`} title={thread.title} />
                  {canErase
                    ? <Button variant="ghost" size="icon" onClick={erase} disabled={remove.isPending} aria-label="Excluir a conversa"><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>
                    : <ReportButton type="post" targetId={threadId} targetName={thread.author_name} authorId={thread.author_id} excerpt={`${thread.title}\n${thread.text}`} />}
                </header>
                <h2 className="break-words text-lg font-bold leading-snug text-foreground">{thread.title}</h2>
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">{thread.text}</p>
                <PostFiles files={thread.attachments} />
                {thread.poll?.options?.length > 0 && <Poll threadId={threadId} options={thread.poll.options} canVote={access.isMember} />}
              </article>
              <h3 className="font-bold text-foreground">{plural(replies.data?.length, 'resposta')}</h3>
              <PostComments
                kind="reply" folder="community_threads" query={replies}
                onAdd={(data) => run(add, data)} adding={add.isPending}
                onRemove={(reply) => run(removeReply, reply.id)} canRemove={() => canErase}
                blocked={!access.isMember && (
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="text-sm text-muted-foreground">Participe da comunidade para responder.</p>
                    {joinButton}
                  </div>
                )}
              />
            </>
          );
        }}
      </QueryState>
    </div>
  );
}
