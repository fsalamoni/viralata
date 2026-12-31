/**
 * Conversas da comunidade: a lista e, com `?topico=ID` no endereço, uma delas.
 * O endereço guarda a conversa aberta: dá para voltar e para mandar o link.
 */
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BarChart3, MessageCircle, Plus } from 'lucide-react';
import { ago } from '@/components/PostCard';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { UserAvatar } from '@/components/ui/user-avatar';
import { plural } from '@/core/utils/plural';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import { useThreads } from '../hooks/useCommunityContent';
import Thread from './forum/Thread';
import ThreadForm from './forum/ThreadForm';

export default function ForumTab({ community, access, joinButton }) {
  const [params, setParams] = useSearchParams();
  const topic = params.get('topico');
  const query = useThreads(community.id);
  const [writing, setWriting] = useState(false);
  const go = (id) => setParams(id ? { tab: 'forum', topico: id } : { tab: 'forum' });

  if (topic) return <Thread key={topic} threadId={topic} community={community} access={access} joinButton={joinButton} onClose={() => go()} />;

  const button = access.isMember && (
    <Button onClick={() => setWriting(true)}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Nova conversa</Button>
  );
  return (
    <div className="space-y-4">
      <QueryState queries={[query]} what="as conversas">
        {() => (query.data.length === 0 ? (
          <EmptyState
            icon={MessageCircle} title="Nenhuma conversa ainda" action={button || joinButton}
            description={access.isMember ? 'Tire uma dúvida, peça ajuda ou combine um transporte.' : 'Participe da comunidade para começar uma.'}
          />
        ) : (
          <>
            <div className="flex justify-end">{button || joinButton}</div>
            <ul className="space-y-3">
              {query.data.map((t) => (
                <li key={t.id}>
                  <Link
                    to={`/comunidade/${community.id}?tab=forum&topico=${t.id}`}
                    className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/50"
                  >
                    <UserAvatar name={t.author_name} photoUrl={t.author_photo} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-bold text-foreground">{t.title}</span>
                      <span className="mt-0.5 line-clamp-2 break-words text-sm text-muted-foreground">{t.text}</span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                        <span>{t.author_name} · {ago(t.updated_at || t.created_at)}</span>
                        <span className="inline-flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />{plural(t.messages_count, 'resposta')}</span>
                        {t.poll && <span className="inline-flex items-center gap-1"><BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />Enquete</span>}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ))}
      </QueryState>
      {writing && <ThreadForm communityId={community.id} onClose={() => setWriting(false)} onSaved={go} />}
    </div>
  );
}
