/** Publicação de mural: a mesma na página do abrigo, na comunidade e no mural aberto. */
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { FileText, Heart, MessageCircle } from 'lucide-react';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { cn } from '@/core/lib/utils';
import { parseTimestamp } from '@/core/utils/timestamp';
import ImageZoomDialog from '@/modules/organizations/components/ImageZoomDialog';
import { ReportButton } from '@/modules/reports/components/ReportButton';

/** "há 3 dias". */
export function ago(value) {
  const date = parseTimestamp(value);
  return date ? formatDistanceToNow(date, { addSuffix: true, locale: ptBR }) : '';
}

const isImage = (file) => file.kind === 'image' || /^image/.test(file.type || file.content_type || '')
  || /\.(jpe?g|png|gif|webp|avif|heic|heif)(\?|$)/i.test(file.url);
const action = 'flex min-h-11 items-center gap-1.5 text-sm font-medium transition-colors';

/** Fotos ampliáveis e os outros arquivos como link. */
export function PostFiles({ files }) {
  const [zoom, setZoom] = useState(null);
  const valid = (files || []).filter((a) => a?.url);
  const images = valid.filter(isImage);
  return (
    <>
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
      {valid.filter((a) => !isImage(a)).map((file) => (
        <a key={file.url} href={file.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-sm underline">
          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 truncate">{file.name || 'Anexo'}</span>
        </a>
      ))}
      {zoom && <ImageZoomDialog src={zoom.url} name={zoom.name} alt="Foto da publicação" open onOpenChange={() => setZoom(null)} />}
    </>
  );
}

/**
 * @param {string} author nome de quem publicou
 * @param {React.ReactNode} when data ou situação
 * @param {{to: string, label: string}} [origin] de qual abrigo ou comunidade, no mural aberto
 * @param {React.ReactNode} [badge]
 * @param {React.ReactNode} [menu] opções de quem cuida, no lugar de "Denunciar"
 * @param {() => void} [onLike] sem ele, a publicação não aceita curtida
 * @param {{count: number, list: React.ReactNode}} [comments]
 */
export default function PostCard({
  post, author, when, origin, badge, menu, onLike, liked = false, liking = false, comments, children,
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const text = post.text ?? post.content;

  return (
    <article className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <header className="flex items-center gap-3">
        <UserAvatar name={author} photoUrl={post.author_photo} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{author}</p>
          <p className="text-xs text-muted-foreground">
            {origin && <><Link to={origin.to} className="font-medium text-primary underline-offset-2 hover:underline">{origin.label}</Link>{' · '}</>}
            {when}{post.edited && ' · editada'}
          </p>
        </div>
        {badge}
        {menu || (
          <ReportButton
            type="post" targetId={post.id} targetName={author} authorId={post.author_id}
            excerpt={[post.title, text].filter(Boolean).join('\n')}
          />
        )}
      </header>

      {post.title && <h3 className="break-words text-base font-bold leading-snug text-foreground">{post.title}</h3>}
      {text && <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">{text}</p>}
      <PostFiles files={post.attachments} />
      {post.tags?.length > 0 && <p className="text-xs text-muted-foreground">{post.tags.map((t) => `#${t}`).join(' ')}</p>}

      {(onLike || comments) && (
        <div className="flex gap-5 border-t border-border pt-1">
          {onLike && (
            <button
              type="button" disabled={liking} aria-pressed={liked} aria-label={`Curtir, ${post.likes_count || 0}`}
              onClick={() => (user?.uid ? onLike() : navigate('/login', { state: { from: location } }))}
              className={cn(action, liked ? 'text-primary' : 'text-muted-foreground hover:text-primary')}
            >
              <Heart className={cn('h-5 w-5', liked && 'fill-current')} aria-hidden="true" />{post.likes_count || 0}
            </button>
          )}
          {comments && (
            <button
              type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Comentários, ${comments.count}`}
              className={cn(action, 'text-muted-foreground hover:text-primary')}
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />{comments.count}
            </button>
          )}
        </div>
      )}
      {open && <div className="border-t border-border pt-3">{comments?.list}</div>}
      {children}
    </article>
  );
}
