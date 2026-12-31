/** Publicação do mural do abrigo, igual na página do abrigo, no painel e no mural aberto. */
import { Pin } from 'lucide-react';
import PostCard, { ago } from '@/components/PostCard';
import PostComments from '@/components/PostComments';
import { Badge } from '@/components/ui/badge';
import {
  useAddClubPostComment, useClubPostComments, useDeleteClubPostComment, useMyLikedPostIds, useToggleClubPostLike,
} from '@/modules/organizations/hooks/useClubFeed';
import { run } from '@/modules/shelter/components/operations/shared';
import {
  POST_STATUS, derivePostStatus, hiddenCommentIds, postDateMs,
} from '@/modules/shelter/domain/engagement/mural';
import { useMuralActions } from '@/modules/shelter/hooks/useShelterMural';

/**
 * @param {boolean} [moderate] a pessoa cuida do mural: vê e oculta comentários
 * @param {React.ReactNode} [when] no painel, situação no lugar da data
 * @param {React.ReactNode} [menu] no painel, as opções no lugar de "Denunciar"
 */
export default function MuralPost({ post, clubId, moderate = false, when, origin, menu, children }) {
  const { data: likedIds = [] } = useMyLikedPostIds(clubId);
  const toggleLike = useToggleClubPostLike(clubId);
  // Rascunho e agendada ainda não têm quem curta.
  const seen = ![POST_STATUS.DRAFT, POST_STATUS.SCHEDULED].includes(derivePostStatus(post));

  return (
    <PostCard
      post={post} author={post.author_name || 'Equipe do abrigo'} when={when || ago(postDateMs(post))} origin={origin} menu={menu}
      badge={post.pinned && !origin && <Badge variant="secondary"><Pin className="mr-1 h-3 w-3" aria-hidden="true" />Fixada</Badge>}
      onLike={seen && post.allow_likes ? () => run(toggleLike, post) : undefined}
      liked={likedIds.includes(post.id)} liking={toggleLike.isPending}
      comments={seen && post.allow_comments ? {
        count: Math.max(0, (post.comments_count || 0) - (moderate ? 0 : hiddenCommentIds(post).length)),
        list: <Comments post={post} clubId={clubId} moderate={moderate} />,
      } : undefined}
    >
      {children}
    </PostCard>
  );
}

function Comments({ post, clubId, moderate }) {
  const add = useAddClubPostComment(post.id);
  const remove = useDeleteClubPostComment(post.id);
  const { hideComment } = useMuralActions(clubId);
  return (
    <PostComments
      query={useClubPostComments(post.id)}
      onAdd={({ text }) => run(add, { post, text })} adding={add.isPending}
      onRemove={(comment) => run(remove, comment.id)}
      hidden={hiddenCommentIds(post)}
      onHide={moderate ? (comment, hidden) => run(hideComment, { postId: post.id, commentId: comment.id, hidden }) : undefined}
    />
  );
}
