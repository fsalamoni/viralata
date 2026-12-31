/** Publicação do mural, igual na página do abrigo e no painel. */
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  FileText, Heart, MessageCircle, Pin, Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { cn } from '@/core/lib/utils';
import ImageZoomDialog from '@/modules/organizations/components/ImageZoomDialog';
import {
  useAddClubPostComment, useClubPostComments, useDeleteClubPostComment, useMyLikedPostIds, useToggleClubPostLike,
} from '@/modules/organizations/hooks/useClubFeed';
import { ReportButton } from '@/modules/reports/components/ReportButton';
import { run } from '@/modules/shelter/components/operations/shared';
import {
  POST_STATUS, derivePostStatus, hiddenCommentIds, postDateMs,
} from '@/modules/shelter/domain/engagement/mural';
import { useMuralActions } from '@/modules/shelter/hooks/useShelterMural';

const ago = (ms) => (ms ? formatDistanceToNow(new Date(ms), { addSuffix: true, locale: ptBR }) : '');
const isImage = (file) => /^image/.test(file.type || '') || /\.(jpe?g|png|gif|webp|avif|heic|heif)(\?|$)/i.test(file.url);
const action = 'flex min-h-11 items-center gap-1.5 text-sm font-medium transition-colors';

/**
 * @param {boolean} [moderate] a pessoa cuida do mural: vê e oculta comentários
 * @param {React.ReactNode} [when] no painel, situação no lugar da data
 * @param {React.ReactNode} [menu] no painel, as opções no lugar de "Denunciar"
 */
export default function MuralPost({ post, clubId, moderate = false, when, menu, children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: likedIds = [] } = useMyLikedPostIds(clubId);
  const toggleLike = useToggleClubPostLike(clubId);
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(null);

  // Rascunho e agendada ainda não têm quem curta.
  const seen = ![POST_STATUS.DRAFT, POST_STATUS.SCHEDULED].includes(derivePostStatus(post));
  const liked = likedIds.includes(post.id);
  const author = post.author_name || 'Equipe do abrigo';
  const files = (post.attachments || []).filter((a) => a?.url);
  const images = files.filter(isImage);
  const others = files.filter((a) => !isImage(a));
  const comments = Math.max(0, (post.comments_count || 0) - (moderate ? 0 : hiddenCommentIds(post).length));

  const like = () => (user?.uid ? run(toggleLike, post) : navigate('/login', { state: { from: location } }));

  return (
    <article className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <header className="flex items-center gap-3">
        <UserAvatar name={author} photoUrl={post.author_photo} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{author}</p>
          <p className="text-xs text-muted-foreground">
            {when || ago(postDateMs(post))}{post.edited && ' · editada'}
          </p>
        </div>
        {post.pinned && <Badge variant="secondary"><Pin className="mr-1 h-3 w-3" aria-hidden="true" />Fixada</Badge>}
        {menu || (
          <ReportButton
            type="post" targetId={post.id} targetName={author} authorId={post.author_id}
            excerpt={[post.title, post.content].filter(Boolean).join('\n')}
          />
        )}
      </header>

      {post.title && <h3 className="break-words text-base font-bold leading-snug text-foreground">{post.title}</h3>}
      {post.content && <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">{post.content}</p>}

      {images.length > 0 && (
        <div className={cn('grid gap-1.5', images.length === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
          {images.map((image, i) => (
            <button
              key={image.url} type="button" onClick={() => setZoom(image)} aria-label={`Ampliar a foto ${i + 1}`}
              className="overflow-hidden rounded-xl border border-border bg-muted"
            >
              <img src={image.url} alt="" loading="lazy" className={cn('w-full object-cover', images.length === 1 ? 'max-h-96' : 'aspect-square')} />
            </button>
          ))}
        </div>
      )}
      {others.map((file) => (
        <a key={file.url} href={file.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-sm underline">
          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 truncate">{file.name || 'Anexo'}</span>
        </a>
      ))}
      {post.tags?.length > 0 && <p className="text-xs text-muted-foreground">{post.tags.map((t) => `#${t}`).join(' ')}</p>}

      {seen && (post.allow_likes || post.allow_comments) && (
        <div className="flex gap-5 border-t border-border pt-1">
          {post.allow_likes && (
            <button
              type="button" onClick={like} disabled={toggleLike.isPending} aria-pressed={liked} aria-label={`Curtir, ${post.likes_count || 0}`}
              className={cn(action, liked ? 'text-primary' : 'text-muted-foreground hover:text-primary')}
            >
              <Heart className={cn('h-5 w-5', liked && 'fill-current')} aria-hidden="true" />{post.likes_count || 0}
            </button>
          )}
          {post.allow_comments && (
            <button
              type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Comentários, ${comments}`}
              className={cn(action, 'text-muted-foreground hover:text-primary')}
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />{comments}
            </button>
          )}
        </div>
      )}
      {open && <Comments post={post} clubId={clubId} moderate={moderate} />}
      {children}
      {zoom && <ImageZoomDialog src={zoom.url} name={zoom.name} alt="Foto da publicação" open onOpenChange={() => setZoom(null)} />}
    </article>
  );
}

function Comments({ post, clubId, moderate }) {
  const { user } = useAuth();
  const location = useLocation();
  const confirm = useConfirm();
  const { data = [], isLoading, isError, refetch } = useClubPostComments(post.id);
  const add = useAddClubPostComment(post.id);
  const remove = useDeleteClubPostComment(post.id);
  const { hideComment } = useMuralActions(clubId);
  const [text, setText] = useState('');
  const hidden = hiddenCommentIds(post);
  const list = moderate ? data : data.filter((c) => !hidden.includes(c.id));

  const send = async (event) => {
    event.preventDefault();
    if (text.trim() && await run(add, { post, text })) setText('');
  };
  const erase = async (comment) => {
    if (await confirm({ title: 'Excluir o seu comentário?', confirmLabel: 'Excluir', destructive: true })) run(remove, comment.id);
  };

  return (
    <div className="space-y-3 border-t border-border pt-3">
      {isLoading && <Skeleton className="h-14 rounded-xl" />}
      {isError && <Button variant="outline" size="sm" onClick={() => refetch()}>Não carregou. Tentar de novo</Button>}
      {!isLoading && !isError && list.length === 0 && <p className="text-sm text-muted-foreground">Nenhum comentário ainda.</p>}
      <ul className="space-y-2">
        {list.map((comment) => {
          const mine = comment.author_id === user?.uid;
          const isHidden = hidden.includes(comment.id);
          return (
            <li key={comment.id} className="flex items-start gap-2">
              <UserAvatar name={comment.author_name} photoUrl={comment.author_photo} />
              <div className={cn('min-w-0 flex-1 rounded-xl bg-muted px-3 py-2', isHidden && 'opacity-60')}>
                <p className="text-xs font-semibold text-foreground">
                  {comment.author_name} <span className="font-normal text-muted-foreground">{isHidden ? 'oculto do público' : ago(comment.created_at_ms)}</span>
                </p>
                <p className="whitespace-pre-wrap break-words text-sm text-foreground">{comment.text}</p>
              </div>
              {mine && (
                <Button variant="ghost" size="icon" onClick={() => erase(comment)} aria-label="Excluir o meu comentário">
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
              {!mine && moderate && (
                <Button
                  variant="ghost" size="sm" disabled={hideComment.isPending}
                  onClick={() => run(hideComment, { postId: post.id, commentId: comment.id, hidden: !isHidden })}
                >
                  {isHidden ? 'Mostrar' : 'Ocultar'}
                </Button>
              )}
              {!mine && !moderate && (
                <ReportButton type="comment" targetId={comment.id} targetName={comment.author_name} excerpt={comment.text} authorId={comment.author_id} />
              )}
            </li>
          );
        })}
      </ul>
      {user?.uid ? (
        <form onSubmit={send} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Textarea
            rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)}
            aria-label="Seu comentário" placeholder="Escreva um comentário" className="min-h-11"
          />
          <Button type="submit" disabled={!text.trim() || add.isPending}>{add.isPending ? 'Enviando…' : 'Comentar'}</Button>
        </form>
      ) : (
        <Link to="/login" state={{ from: location }} className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline">Entre para comentar</Link>
      )}
    </div>
  );
}
