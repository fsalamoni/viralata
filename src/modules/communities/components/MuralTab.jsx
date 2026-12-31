/** Mural da comunidade: avisos de quem cuida, com curtidas e comentários de todo mundo. */
import { useState } from 'react';
import { MessageSquare, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import { useCommunityPosts } from '../hooks/useCommunityContent';
import CommunityPost from './CommunityPost';
import PostForm from './PostForm';

export default function MuralTab({ community, access }) {
  const query = useCommunityPosts(community.id);
  const [writing, setWriting] = useState(false);
  const button = access.canPost && (
    <Button onClick={() => setWriting(true)}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Nova publicação</Button>
  );

  return (
    <div className="space-y-4">
      <QueryState queries={[query]} what="o mural">
        {() => (query.data.length === 0 ? (
          <EmptyState
            icon={MessageSquare} title="Nada no mural ainda" action={button}
            description={access.canPost ? 'Conte uma novidade ou dê as boas-vindas a quem chegar.' : 'Os avisos da comunidade aparecem aqui.'}
          />
        ) : (
          <>
            {button && <div className="flex justify-end">{button}</div>}
            {query.data.map((post) => <CommunityPost key={post.id} post={post} community={community} />)}
          </>
        ))}
      </QueryState>
      {writing && <PostForm communityId={community.id} onClose={() => setWriting(false)} />}
    </div>
  );
}
