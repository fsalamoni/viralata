import React, { useState } from 'react';
import { toast } from 'sonner';
import { ChevronDown, Flag, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { AttachmentGallery } from '@/components/ui/attachments';
import { ReportDialog } from '@/modules/reports/components/ReportButton';
import { cn } from '@/core/lib/utils';
import { parseTimestamp } from '@/core/utils/timestamp';

const timeOf = (ms) => parseTimestamp(ms)?.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) || '';

/**
 * Uma mensagem. `isOurs` decide o lado e a cor; `isMine` libera editar e
 * apagar (no abrigo, a equipe toda fica do mesmo lado, mas cada pessoa só mexe
 * no que escreveu).
 */
export default function MessageBubble({ message, isOurs, isMine, author, onEdit, onDelete }) {
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false);
  const text = message.text?.trim();

  const run = async (action, failure) => {
    setBusy(true);
    try {
      await action();
      setDraft(null);
    } catch {
      toast.error(failure);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await confirmDialog({
      title: 'Apagar esta mensagem?',
      description: 'Ela some para todas as pessoas da conversa e não dá para desfazer.',
      confirmLabel: 'Apagar',
    });
    if (ok) await run(() => onDelete(message), 'Não foi possível apagar a mensagem. Tente de novo.');
  };

  if (draft !== null) {
    return (
      <form
        className="ml-auto w-full max-w-md space-y-2 rounded-2xl border border-border bg-card p-3"
        onSubmit={(e) => { e.preventDefault(); run(() => onEdit(message, draft), 'Não foi possível salvar a mensagem. Tente de novo.'); }}
      >
        <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} autoFocus aria-label="Editar mensagem" />
        <div className="flex justify-end gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)} disabled={busy}>Cancelar</Button>
          <Button type="submit" size="sm" disabled={busy || !draft.trim()}>Salvar</Button>
        </div>
      </form>
    );
  }

  return (
    <div className={cn('flex w-full', isOurs && 'justify-end')}>
      <div
        className={cn(
          'max-w-[85%] rounded-2xl px-3 py-2 text-sm sm:max-w-[70%]',
          isOurs ? 'rounded-br-sm bg-primary text-primary-foreground' : 'rounded-bl-sm border border-border bg-secondary text-secondary-foreground',
        )}
      >
        {author && <p className={cn('mb-0.5 text-xs font-semibold', !isOurs && 'text-primary')}>{author}</p>}
        {message.deleted ? (
          <p className="italic opacity-80">Mensagem apagada</p>
        ) : (
          <>
            {text && <p className="whitespace-pre-wrap break-words">{text}</p>}
            <AttachmentGallery attachments={message.attachments} className={cn(text && 'mt-2')} />
          </>
        )}
        {message.deleted ? (
          <p className="mt-0.5 text-right text-xs opacity-80">{timeOf(message.created_at_ms)}</p>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger
              className="-mb-1 -mr-1 ml-auto flex min-h-6 items-center gap-0.5 rounded px-1 text-xs opacity-90 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              disabled={busy}
            >
              <span className="sr-only">Opções da mensagem das </span>
              {message.edited && 'editada · '}
              {timeOf(message.created_at_ms)}
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {isMine ? (
                <>
                  {text && onEdit && <DropdownMenuItem onClick={() => setDraft(message.text)}><Pencil className="mr-2 h-4 w-4" /> Editar</DropdownMenuItem>}
                  <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={remove}><Trash2 className="mr-2 h-4 w-4" /> Apagar</DropdownMenuItem>
                </>
              ) : (
                <DropdownMenuItem onClick={() => setReporting(true)}><Flag className="mr-2 h-4 w-4" /> Denunciar</DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {reporting && (
        <ReportDialog
          open
          onOpenChange={setReporting}
          type="message"
          targetId={message.id}
          targetName={message.sender_name}
          excerpt={text || 'Anexo'}
        />
      )}
    </div>
  );
}
