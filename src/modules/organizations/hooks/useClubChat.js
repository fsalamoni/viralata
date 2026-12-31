import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useLive } from '@/core/hooks/useLive';
import {
  openOrCreateChatThread,
  sendClubChatMessage,
  subscribeClubMessages,
  subscribeClubThreads,
} from '../services/clubChatService';

/** Mensagens da conversa, em tempo real. */
export const useClubChatMessages = (threadId) => useLive(subscribeClubMessages, threadId);

/** Conversas que as pessoas abriram com o abrigo (uso da equipe), em tempo real. */
export const useClubChatThreads = (clubId) => useLive(subscribeClubThreads, clubId);

/** Escreve para o abrigo. A conversa nasce com a primeira mensagem. */
export function useWriteToClub(club) {
  const { user, userProfile } = useAuth();
  return async (threadId, input) => {
    const id = threadId || (await openOrCreateChatThread(club, user, userProfile)).id;
    return sendClubChatMessage(id, input, user, userProfile);
  };
}

/** Responde em nome do abrigo. */
export function useReplyAsClub() {
  const { user, userProfile } = useAuth();
  return (threadId, input) => sendClubChatMessage(threadId, input, user, { ...userProfile, __role: 'ong_member' });
}
