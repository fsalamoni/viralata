import React, { useEffect, useMemo, useRef } from 'react';
import { ArrowLeft, MessagesSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ErrorState';
import { cn } from '@/core/lib/utils';
import { withDayMarks } from '@/modules/chat/domain/conversations';
import MessageBubble from './MessageBubble';
import ChatComposer from './ChatComposer';

/**
 * Lugar da conversa ao lado da lista. No celular ela ocupa o espaço entre o
 * cabeçalho (4rem) e a barra de baixo.
 */
export function ConversationPane({ open, children }) {
  return (
    <section
      className={cn(
        'fixed inset-x-0 bottom-[var(--bottom-tab-bar-height,0px)] top-16 z-20 min-h-0 flex-col bg-card md:bottom-[var(--legal-footer-height,0px)] lg:static lg:z-auto',
        open ? 'flex' : 'hidden lg:flex',
      )}
      aria-label="Conversa aberta"
    >
      {children}
    </section>
  );
}

/**
 * Uma conversa: quem é, mensagens e campo para escrever. Serve às conversas
 * entre pessoas, aos grupos e às conversas com abrigos (dos dois lados).
 *
 * @param {object} props
 * @param {object} props.messages resultado de `useLive`
 * @param {(message) => boolean} props.isOurs mensagem deste lado da conversa
 * @param {boolean} [props.showAuthors] mostra o nome de quem escreveu
 * @param {React.ReactNode} [props.actions] botões do cabeçalho
 * @param {Function} [props.onEdit] sem ela, ninguém edita
 * @param {React.ReactNode} [props.closed] aviso no lugar do campo de escrever
 */
export default function ConversationView({
  title, subtitle, avatar, actions, messages, currentUserId, isOurs, showAuthors = false,
  emptyText = 'Nenhuma mensagem ainda. Diga olá!', onBack, onSend, onEdit, onDelete, initialText, closed,
}) {
  const scrollRef = useRef(null);
  const rows = useMemo(() => withDayMarks(messages.data), [messages.data]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [rows.length, messages.isLoading]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-border px-3 py-2">
        {onBack && (
          <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0 lg:hidden" onClick={onBack} aria-label="Voltar para as conversas">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        )}
        {avatar}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-foreground">{title}</h2>
          {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {actions}
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-3 py-4" role="log" aria-label={`Mensagens com ${title}`}>
        {messages.isError ? (
          <ErrorState title="Não foi possível carregar as mensagens" onRetry={messages.refetch} />
        ) : messages.isLoading ? (
          [1, 2, 3].map((i) => <Skeleton key={i} className={cn('h-12 w-[60%] rounded-2xl', i % 2 === 0 && 'ml-auto')} />)
        ) : rows.length === 0 ? (
          <EmptyState icon={MessagesSquare} title={emptyText} className="py-10" />
        ) : (
          rows.map(({ day, isFirst, message }) => (
            <React.Fragment key={message.id}>
              {day && <p className="py-2 text-center text-xs font-medium text-muted-foreground">{day}</p>}
              <MessageBubble
                message={message}
                isOurs={isOurs(message)}
                isMine={message.sender_id === currentUserId}
                author={showAuthors && isFirst && message.sender_id !== currentUserId ? message.sender_name : null}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            </React.Fragment>
          ))
        )}
      </div>

      {closed || <ChatComposer onSend={onSend} initialText={initialText} />}
    </div>
  );
}
