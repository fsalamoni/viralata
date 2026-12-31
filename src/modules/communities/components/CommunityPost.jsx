/** Publicação do mural de uma comunidade, igual na página dela e no mural aberto. */
import { useState } from 'react';
import { MoreVertical, Pencil, Trash2 } from 'lucide-react';
import PostCard, { ago } from '@/components/PostCard';
import PostComments from '@/components/PostComments';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { run } from '@/modules/shelter/components/operations/shared';
import { useCommunityAccess } from '../hooks/useCommunities';
import {
  useAddPostComment, useDeletePost, useDeletePostComment, useMyLikedCommunityPosts, usePostComments, useTogglePostLike,
} from '../hooks/useCommunityContent';
import PostForm from './PostForm';

export default function CommunityPost({ post, community, origin }) {
  const { user } = useAuth();
  const confirm = useConfirm();
  const { isAdmin } = useCommunityAccess(community);
  const { data: likedIds = [] } = useMyLikedCommunityPosts();
  const like = useTogglePostLike();
  const remove = useDeletePost();
  const [editing, setEditing] = useState(false);
  const mine = Boolean(user?.uid) && post.author_id === user.uid;

  const erase = async () => {
    const ok = await confirm({
      title: 'Excluir a publicação?', description: 'As curtidas e os comentários somem junto.', confirmLabel: 'Excluir', destructive: true,
    });
    if (ok) run(remove, post.id, 'Publicação excluída.');
  };

  return (
    <>
      <PostCard
        post={post} author={post.author_name || 'Participante'} when={ago(post.created_at)} origin={origin}
        onLike={() => run(like, post.id)} liked={likedIds.includes(post.id)} liking={like.isPending}
        comments={{ count: post.comments_count || 0, list: <Comments post={post} canRemove={mine || isAdmin} /> }}
        menu={(mine || isAdmin) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Opções da publicação"><MoreVertical className="h-5 w-5" aria-hidden="true" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {mine && <DropdownMenuItem className="min-h-11" onSelect={() => setEditing(true)}><Pencil className="mr-2 h-4 w-4" aria-hidden="true" />Editar</DropdownMenuItem>}
              <DropdownMenuItem className="min-h-11 text-destructive" onSelect={erase}><Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />Excluir</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      />
      {editing && <PostForm communityId={post.community_id} post={post} onClose={() => setEditing(false)} />}
    </>
  );
}

function Comments({ post, canRemove }) {
  const add = useAddPostComment(post.id);
  const remove = useDeletePostComment(post.id);
  return (
    <PostComments
      query={usePostComments(post.id)}
      onAdd={({ text }) => run(add, text)} adding={add.isPending}
      onRemove={(comment) => run(remove, comment.id)} canRemove={() => canRemove}
    />
  );
}
