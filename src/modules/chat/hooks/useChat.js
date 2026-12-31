import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import {
  subscribeToConversations,
  subscribeToMessages,
  getOrCreateDirectConversation,
  openConversationAboutPet,
  createGroupConversation,
  startGroupFromConversation,
  renameConversation,
  leaveConversation,
  hideConversation,
  setConversationBlocked,
  sendMessage,
} from '../services/chatService';
import { listPublicProfiles } from '@/core/services/publicProfileService';
import { useLive } from '@/core/hooks/useLive';
import { logger } from '@/core/lib/logger';
import { useReadNotices } from '@/modules/notifications/hooks/useNotifications';
import { subscribeMyClubThreads } from '@/modules/organizations/services/clubChatService';
import { isUnread, mergeConversations } from '../domain/conversations';

/** Lista de usuários da plataforma, para iniciar uma nova conversa. */
export function useChatUserDirectory({ enabled = true } = {}) {
  return useQuery({
    enabled,
    queryKey: ['public-profiles'],
    queryFn: listPublicProfiles,
    staleTime: 1000 * 60 * 2,
  });
}

/** Conversas da pessoa, em tempo real: outras pessoas, grupos e abrigos numa lista só. */
export function useConversations() {
  const { user } = useAuth();
  const people = useLive(subscribeToConversations, user?.uid);
  const shelters = useLive(subscribeMyClubThreads, user?.uid);
  const conversations = useMemo(
    () => mergeConversations(people.data, shelters.data),
    [people.data, shelters.data],
  );
  return {
    conversations,
    isLoading: people.isLoading || shelters.isLoading,
    isError: people.isError || shelters.isError,
    refetch: () => { people.refetch(); shelters.refetch(); },
  };
}

/** Mensagens de uma conversa, em tempo real. */
export const useMessages = (conversationId) => useLive(subscribeToMessages, conversationId);

/**
 * Marca como lida a conversa aberta e os avisos que apontam para ela. Repete
 * quando chega mensagem nova com a conversa na tela.
 */
export function useMarkRead(conversation, link, mark) {
  const { user } = useAuth();
  useReadNotices(link);
  const unread = isUnread(conversation, user?.uid);
  const lastAt = conversation?.last_message?.at_ms;

  useEffect(() => {
    if (unread) mark(conversation, user.uid).catch((err) => logger.warn('Marcar conversa como lida', err?.code));
    // O gatilho é a última mensagem; `conversation` muda a cada atualização da lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation?.id, lastAt, unread]);
}

/**
 * Ações de chat já vinculadas ao usuário/perfil atual. Todas retornam Promise
 * e propagam erros para que a UI exiba toasts apropriados.
 */
export function useChatActions() {
  const { user, userProfile } = useAuth();

  return useMemo(
    () => ({
      startAboutPet: (pet) => openConversationAboutPet(user, userProfile, pet),
      startDirect: (other) => getOrCreateDirectConversation(user, userProfile, other),
      createGroup: (people, title) => createGroupConversation(user, userProfile, people, title),
      startGroupFrom: (conversation, newPeople, title) => startGroupFromConversation(conversation, newPeople, title, user, userProfile),
      rename: (conversationId, title) => renameConversation(conversationId, title),
      leave: (conversation) => leaveConversation(conversation, user),
      hide: (conversation) => hideConversation(conversation, user),
      block: (conversation, blocked) => setConversationBlocked(conversation, user, blocked),
      send: (conversation, payload) => sendMessage(conversation, payload, user, userProfile),
    }),
    [user, userProfile],
  );
}
