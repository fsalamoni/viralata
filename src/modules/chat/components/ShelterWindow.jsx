import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ErrorState';
import { CONVERSATION_TYPE } from '@/modules/chat/domain/constants';
import { useMarkRead } from '@/modules/chat/hooks/useChat';
import { useClub } from '@/modules/organizations/hooks/useClubs';
import { useClubChatMessages, useWriteToClub } from '@/modules/organizations/hooks/useClubChat';
import { deleteClubChatMessage, markClubChatRead, updateClubChatMessage } from '@/modules/organizations/services/clubChatService';
import { ConversationAvatar } from './ConversationList';
import ConversationView from './ConversationView';

/** Conversa da pessoa com um abrigo. `conversation` só existe depois da primeira mensagem. */
export default function ShelterWindow({ clubId, conversation, currentUserId, initialText, onClose }) {
  const { data: club, isLoading, isError, refetch } = useClub(clubId);
  const messages = useClubChatMessages(conversation?.id);
  const write = useWriteToClub(club);
  useMarkRead(conversation, `/chat?abrigo=${clubId}`, markClubChatRead);

  if (isLoading) return <div className="space-y-3 p-4"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-40" /></div>;
  if (isError || !club) return <ErrorState className="m-4" title="Não foi possível abrir a conversa com este abrigo" onRetry={refetch} />;

  return (
    <ConversationView
      key={clubId}
      title={club.name}
      subtitle="A equipe do abrigo lê e responde por aqui"
      avatar={<ConversationAvatar conversation={{ type: CONVERSATION_TYPE.SHELTER }} />}
      messages={messages}
      currentUserId={currentUserId}
      isOurs={(m) => m.sender_id === currentUserId}
      showAuthors
      emptyText="Escreva para o abrigo. A equipe recebe um aviso."
      initialText={initialText}
      onBack={onClose}
      onSend={(input) => write(conversation?.id, input)}
      onEdit={(message, text) => updateClubChatMessage(conversation.id, message, text)}
      onDelete={(message) => deleteClubChatMessage(conversation.id, message)}
      actions={<Button asChild variant="ghost" size="sm" className="shrink-0"><Link to={`/organizacoes/${clubId}`}>Ver abrigo</Link></Button>}
      closed={club.chat_enabled === false && (
        <p className="border-t border-border p-4 text-center text-sm text-muted-foreground">Este abrigo não está atendendo por aqui no momento.</p>
      )}
    />
  );
}
