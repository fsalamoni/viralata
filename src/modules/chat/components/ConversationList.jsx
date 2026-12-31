import React from 'react';
import { Building2, Users } from 'lucide-react';
import { UserAvatar } from '@/components/ui/user-avatar';
import { cn } from '@/core/lib/utils';
import { formatRelativeTime } from '@/core/utils/time';
import { parseTimestamp } from '@/core/utils/timestamp';
import { CONVERSATION_TYPE } from '@/modules/chat/domain/constants';
import { conversationTitle, directCounterpart, isUnread, lastMessagePreview } from '@/modules/chat/domain/conversations';

export function ConversationAvatar({ conversation, currentUserId }) {
  if (conversation.type === CONVERSATION_TYPE.DIRECT) {
    const other = directCounterpart(conversation, currentUserId);
    return <UserAvatar name={other?.name} photoUrl={other?.photo_url} size="md" />;
  }
  const Icon = conversation.type === CONVERSATION_TYPE.SHELTER ? Building2 : Users;
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
      <Icon className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}

/** Uma linha da lista: de quem é, última mensagem e se tem algo novo. */
export function ConversationRow({ avatar, title, preview, at, unread, badge, selected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected ? 'bg-primary/10' : 'hover:bg-secondary/60',
      )}
    >
      {avatar}
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className={cn('min-w-0 flex-1 truncate text-sm text-foreground', unread ? 'font-bold' : 'font-semibold')}>{title}</span>
          {at && <span className="shrink-0 text-xs text-muted-foreground">{formatRelativeTime(parseTimestamp(at))}</span>}
        </span>
        <span className="mt-0.5 flex items-center gap-2">
          <span className={cn('min-w-0 flex-1 truncate text-sm', unread ? 'font-medium text-foreground' : 'text-muted-foreground')}>{preview}</span>
          {badge}
          {unread && !badge && (
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary"><span className="sr-only">Mensagem nova</span></span>
          )}
        </span>
      </span>
    </button>
  );
}

export default function ConversationList({ conversations, selectedId, currentUserId, onSelect }) {
  return (
    <ul className="space-y-0.5">
      {conversations.map((c) => (
        <li key={c.id}>
          <ConversationRow
            avatar={<ConversationAvatar conversation={c} currentUserId={currentUserId} />}
            title={conversationTitle(c, currentUserId)}
            preview={lastMessagePreview(c, currentUserId)}
            at={c.last_message_at_ms}
            unread={isUnread(c, currentUserId)}
            selected={c.id === selectedId}
            onClick={() => onSelect(c)}
          />
        </li>
      ))}
    </ul>
  );
}
