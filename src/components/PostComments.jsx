/** Comentários de uma publicação ou respostas de uma conversa, com o campo de escrever embaixo. */
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { AttachmentAddButton, PendingAttachmentList, useAttachmentUploader } from '@/components/ui/attachments';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { cn } from '@/core/lib/utils';
import { ReportButton } from '@/modules/reports/components/ReportButton';
import { PostFiles, ago } from './PostCard';

const LABELS = {
  comment: { empty: 'Nenhum comentário ainda.', field: 'Seu comentário', hint: 'Escreva um comentário', send: 'Comentar', login: 'Entre para comentar', name: 'comentário' },
  reply: { empty: 'Ninguém respondeu ainda.', field: 'Sua resposta', hint: 'Escreva uma resposta', send: 'Responder', login: 'Entre para responder', name: 'resposta' },
};

/**
 * @param {'comment'|'reply'} [kind] muda só as palavras
 * @param {(data: {text: string, attachments: object[]}) => Promise<any>} onAdd devolve algo verdadeiro se gravou
 * @param {(comment: object) => void} onRemove quem escreveu sempre pode
 * @param {(comment: object) => boolean} [canRemove] quem mais pode excluir
 * @param {string[]} [hidden] ocultos pela equipe: some para o público
 * @param {(comment: object, hide: boolean) => void} [onHide] só para quem cuida: mostra os ocultos e o botão
 * @param {string} [folder] com pasta, aceita foto e PDF
 * @param {React.ReactNode} [blocked] no lugar do campo, quando a pessoa não pode escrever
 */
export default function PostComments({
  kind = 'comment', query, onAdd, adding, onRemove, canRemove = () => false, hidden = [], onHide, folder, blocked,
}) {
  const { user } = useAuth();
  const location = useLocation();
  const confirm = useConfirm();
  const [text, setText] = useState('');
  const files = useAttachmentUploader({ folder, max: 4 });
  const words = LABELS[kind];
  const list = (query.data || []).filter((c) => onHide || !hidden.includes(c.id));

  const send = async (event) => {
    event.preventDefault();
    if (!text.trim() || !await onAdd({ text, attachments: files.items })) return;
    setText('');
    files.reset();
  };
  const erase = async (comment, mine) => {
    const title = mine ? `Excluir ${kind === 'reply' ? 'a sua resposta' : 'o seu comentário'}?` : `Excluir ${kind === 'reply' ? 'esta resposta' : 'este comentário'}?`;
    if (await confirm({ title, confirmLabel: 'Excluir', destructive: true })) onRemove(comment);
  };

  return (
    <div className="space-y-3">
      {query.isLoading && <Skeleton className="h-14 rounded-xl" />}
      {query.isError && <Button variant="outline" size="sm" onClick={() => query.refetch()}>Não carregou. Tentar de novo</Button>}
      {query.isSuccess && list.length === 0 && <p className="text-sm text-muted-foreground">{words.empty}</p>}
      <ul className="space-y-2">
        {list.map((comment) => {
          const mine = Boolean(user?.uid) && comment.author_id === user.uid;
          const isHidden = hidden.includes(comment.id);
          return (
            <li key={comment.id} className="flex items-start gap-2">
              <UserAvatar name={comment.author_name} photoUrl={comment.author_photo} />
              <div className={cn('min-w-0 flex-1 space-y-2 rounded-xl bg-muted px-3 py-2', isHidden && 'opacity-60')}>
                <p className="text-xs font-semibold text-foreground">
                  {comment.author_name}{' '}
                  <span className="font-normal text-muted-foreground">{isHidden ? 'oculto do público' : ago(comment.created_at_ms || comment.created_at)}</span>
                </p>
                <p className="whitespace-pre-wrap break-words text-sm text-foreground">{comment.text}</p>
                <PostFiles files={comment.attachments} />
              </div>
              {(mine || canRemove(comment)) && (
                <Button variant="ghost" size="icon" onClick={() => erase(comment, mine)} aria-label={mine ? `Excluir ${kind === 'reply' ? 'a minha resposta' : 'o meu comentário'}` : `Excluir ${words.name} de ${comment.author_name}`}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
              {!mine && onHide && <Button variant="ghost" size="sm" onClick={() => onHide(comment, !isHidden)}>{isHidden ? 'Mostrar' : 'Ocultar'}</Button>}
              {!mine && !onHide && !canRemove(comment) && (
                <ReportButton type="comment" targetId={comment.id} targetName={comment.author_name} excerpt={comment.text} authorId={comment.author_id} />
              )}
            </li>
          );
        })}
      </ul>
      {!user?.uid && <Link to="/login" state={{ from: location }} className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline">{words.login}</Link>}
      {user?.uid && (blocked || (
        <form onSubmit={send} className="space-y-2">
          <Textarea
            rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)}
            aria-label={words.field} placeholder={words.hint} className="min-h-11"
          />
          {folder && <PendingAttachmentList items={files.items} onRemove={files.remove} />}
          <div className="flex justify-end gap-2">
            {folder && <AttachmentAddButton onFiles={files.pick} uploading={files.uploading} label="Foto ou PDF" className="h-10" />}
            <Button type="submit" disabled={!text.trim() || adding || files.uploading}>{adding ? 'Enviando…' : words.send}</Button>
          </div>
        </form>
      ))}
    </div>
  );
}
