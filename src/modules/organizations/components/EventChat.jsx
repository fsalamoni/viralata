import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import MessageBubble from '@/modules/chat/components/MessageBubble';
import {
  useEventMessages,
  useSendEventMessage,
  useUpdateEventMessage,
  useDeleteEventMessage,
} from '@/modules/organizations/hooks/useClubs';

function dayLabel(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
}

/**
 * Chat cronológico do evento: todas as mensagens ficam registradas e podem ser
 * editadas/excluídas pelo próprio autor. Reutiliza a bolha de mensagem do chat.
 */
export default function EventChat({ eventId }) {
  const { user } = useAuth();
  const { data: messages = [], isLoading, isError, refetch } = useEventMessages(eventId);
  const send = useSendEventMessage(eventId);
  const update = useUpdateEventMessage(eventId);
  const remove = useDeleteEventMessage(eventId);
  const [draft, setDraft] = useState('');
  const listRef = useRef(null);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    try {
      await send.mutateAsync(text);
    } catch (err) {
      setDraft(text);
      toast.error(err.message || 'Não foi possível enviar a mensagem.');
    }
  };

  const handleEdit = (message, text) => update.mutateAsync({ messageId: message.id, text });
  const handleDelete = (message) => remove.mutateAsync(message.id);

  return (
    <div className="flex max-h-[60vh] min-h-64 flex-col rounded-xl border border-border bg-secondary/30">
      <div ref={listRef} className="flex-1 space-y-2 overflow-y-auto p-4">
        {isLoading ? (
          <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-2/3 rounded-2xl" />)}</div>
        ) : isError ? (
          <ErrorState title="Não foi possível carregar as mensagens" onRetry={refetch} />
        ) : messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Nenhuma mensagem ainda. Combine aqui os detalhes com quem vai.
          </p>
        ) : (
          messages.map((m, i) => {
            const prev = messages[i - 1];
            const isOwn = m.sender_id === user?.uid;
            const showAuthor = !prev || prev.sender_id !== m.sender_id;
            const showDay = !prev || dayLabel(prev.created_at_ms) !== dayLabel(m.created_at_ms);
            return (
              <React.Fragment key={m.id}>
                {showDay && (
                  <div className="my-2 text-center">
                    <span className="rounded-full bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
                      {dayLabel(m.created_at_ms)}
                    </span>
                  </div>
                )}
                <MessageBubble
                  message={m}
                  isOwn={isOwn}
                  showAuthor={showAuthor}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                />
              </React.Fragment>
            );
          })
        )}
      </div>
      <form onSubmit={handleSend} className="flex items-end gap-2 border-t border-border p-3">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend(e);
            }
          }}
          rows={1}
          placeholder="Escreva uma mensagem…"
          className="max-h-32 flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Button type="submit" size="icon" disabled={send.isPending || !draft.trim()} aria-label="Enviar mensagem">
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
