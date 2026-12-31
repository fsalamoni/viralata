/**
 * Serviço de Chat dedicado entre um usuário e uma ONG.
 *
 * Modelo:
 *  - A coleção `club_chat_threads` contém UM documento por par
 *    (clube, usuário). Id determinístico: `${clubId}_${uid}` — assim cada
 *    usuário tem no máximo uma thread por ONG.
 *  - As mensagens vivem em subcoleção `messages`.
 *  - O usuário cria a thread na primeira vez que inicia uma conversa.
 *  - A equipe da ONG pode ler todas as threads da ONG e responder.
 *
 * Regras de segurança (firestore.rules) — já implementadas:
 *  - create da thread: auth + thread.user_id == uid.
 *  - read da thread: o próprio user OU membro da ONG.
 *  - create de mensagem: sender_id == uid.
 *  - update da mensagem: só quem escreveu (texto, anexos e a marca de apagada).
 */

import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  query,
  where,
  serverTimestamp,
  onSnapshot,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { personName } from '@/core/utils/person';
import { logger } from '@/core/lib/logger';
import { createAuditLog } from '@/core/services/auditService';
import { notifyUsers, NOTIFICATION_TYPE } from '@/core/services/notificationService';
import { deleteAttachment } from '@/core/services/storageService';
import { sanitizeAttachments } from '@/modules/chat/services/chatService';
import { CLUB_COLLECTIONS, CLUB_PERMISSION, CHAT_THREAD_STATUS, ORG_CHAT_LIMITS } from '../domain/constants.js';
import { normalizeChatMessageInput } from '../domain/validators.js';
import { listClubStaffIds } from './clubStaffService.js';

const COL = CLUB_COLLECTIONS;

/** Endereço da conversa no painel do abrigo. */
export const clubThreadLink = (clubId, threadId) => `/organizacoes/${clubId}/admin?tab=chat&conversa=${threadId}`;

function threadDocId(clubId, userId) {
  return `${clubId}_${userId}`;
}

function trimmed(value) {
  return String(value ?? '').trim();
}

/** Retorna a thread existente ou null. */
export async function getClubChatThread(clubId, userId) {
  if (!db || !clubId || !userId) return null;
  const snap = await getDoc(doc(db, COL.chatThreads, threadDocId(clubId, userId)));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/**
 * Garante que existe uma thread entre `userId` e a ONG `clubId`. Se já
 * existir, retorna a existente (reabre se estiver `archived`). Se não,
 * cria uma nova. Idempotente.
 */
export async function openOrCreateChatThread(club, user, profile) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  if (!club?.id) throw new Error('Abrigo inválido.');
  const id = threadDocId(club.id, user.uid);
  const ref = doc(db, COL.chatThreads, id);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    const data = existing.data();
    if (data.status === CHAT_THREAD_STATUS.ARCHIVED) {
      await updateDoc(ref, { status: CHAT_THREAD_STATUS.OPEN, updated_at: serverTimestamp() });
    }
    return { id, ...data };
  }
  const payload = {
    id,
    club_id: club.id,
    club_name: trimmed(club.name),
    user_id: user.uid,
    user_name: personName(user, profile, 'Usuário'),
    user_email: user.email || '',
    user_photo: profile?.photo_url || user.photoURL || '',
    status: CHAT_THREAD_STATUS.OPEN,
    last_message: '',
    last_message_at_ms: Date.now(),
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  };
  await setDoc(ref, payload);
  await createAuditLog({ action: 'club_chat_thread_opened', actor: user, details: { club_id: club.id } });
  return { id, ...payload };
}

/** Envia uma mensagem numa thread. Atualiza `last_message` na thread. */
export async function sendClubChatMessage(threadId, input, user, profile) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  if (!threadId) throw new Error('Conversa inválida.');
  const { text } = normalizeChatMessageInput(input);
  const ref = doc(collection(db, COL.chatThreads, threadId, COL.chatMessages));
  const payload = {
    id: ref.id,
    thread_id: threadId,
    sender_id: user.uid,
    sender_name: personName(user, profile, 'Usuário'),
    sender_photo: profile?.photo_url || user.photoURL || '',
    sender_role: profile?.__role || 'user', // 'user' ou 'ong_member' — setado pelo caller
    text,
    attachments: sanitizeAttachments(input.attachments),
    edited: false,
    created_at_ms: Date.now(),
    created_at: serverTimestamp(),
  };
  await setDoc(ref, payload);
  await updateDoc(doc(db, COL.chatThreads, threadId), {
    last_message: payload.text || 'Anexo',
    last_message_at_ms: payload.created_at_ms,
    last_message_sender_id: user.uid,
    [`read_at_ms.${user.uid}`]: payload.created_at_ms,
    status: CHAT_THREAD_STATUS.OPEN,
    updated_at: serverTimestamp(),
  }).catch((err) => logger.warn('sendClubChatMessage: resumo da conversa', { threadId, err: err?.code }));
  await notifyThread(threadId, payload);
  return { id: ref.id, ...payload };
}

/** Avisa o outro lado da conversa. Falha no aviso não desfaz o envio. */
async function notifyThread(threadId, message) {
  try {
    const snap = await getDoc(doc(db, COL.chatThreads, threadId));
    if (!snap.exists()) return;
    const thread = snap.data();
    const fromStaff = message.sender_id !== thread.user_id;
    const recipients = fromStaff
      ? [thread.user_id]
      : await listClubStaffIds(thread.club_id, CLUB_PERMISSION.TEAM);
    await notifyUsers(recipients, {
      title: fromStaff ? thread.club_name || 'Abrigo' : `${message.sender_name} falou com o abrigo`,
      message: message.text.slice(0, 140) || 'Anexo',
      type: NOTIFICATION_TYPE.CHAT_MESSAGE,
      link: fromStaff
        ? `/chat?abrigo=${thread.club_id}`
        : clubThreadLink(thread.club_id, threadId),
      actor: { uid: message.sender_id, displayName: message.sender_name },
    });
  } catch (err) {
    logger.warn('sendClubChatMessage: aviso', { threadId, err: err?.code });
  }
}

/** Se a mensagem mudada era a última, a lista de conversas precisa mostrar a nova. */
async function refreshSummary(threadId, message, text) {
  const ref = doc(db, COL.chatThreads, threadId);
  const thread = (await getDoc(ref)).data();
  if (thread?.last_message_at_ms === message.created_at_ms) await updateDoc(ref, { last_message: text });
}

/** Edita uma mensagem (somente quem escreveu). */
export async function updateClubChatMessage(threadId, message, text) {
  const next = trimmed(text).slice(0, ORG_CHAT_LIMITS.MESSAGE_MAX);
  if (!next) throw new Error('Mensagem vazia.');
  await updateDoc(doc(db, COL.chatThreads, threadId, COL.chatMessages, message.id), {
    text: next,
    edited: true,
    updated_at: serverTimestamp(),
  });
  await refreshSummary(threadId, message, next);
}

/** Apaga o conteúdo de uma mensagem (somente quem escreveu). Fica o aviso de que ela foi apagada. */
export async function deleteClubChatMessage(threadId, message) {
  await updateDoc(doc(db, COL.chatThreads, threadId, COL.chatMessages, message.id), {
    text: '',
    attachments: [],
    deleted: true,
    updated_at: serverTimestamp(),
  });
  await refreshSummary(threadId, message, 'Mensagem apagada');
  (message.attachments || []).forEach((a) => a.path && deleteAttachment(a.path));
}

/** Encerra ou reabre uma conversa. */
export async function setClubChatThreadStatus(threadId, status) {
  await updateDoc(doc(db, COL.chatThreads, threadId), {
    status,
    updated_at: serverTimestamp(),
  });
}

/** Registra até onde a pessoa leu (`read_at_ms.<uid>`). */
export async function markClubChatRead(thread, userId) {
  await updateDoc(doc(db, COL.chatThreads, thread.id), {
    [`read_at_ms.${userId}`]: Math.max(Date.now(), thread.last_message_at_ms || 0),
  });
}

function subscribeList(ref, sort, onData, onError) {
  return onSnapshot(
    ref,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(sort)),
    (err) => { logger.error('Falha ao acompanhar as conversas do abrigo:', err); onError(err); },
  );
}
const newestFirst = (a, b) => (b.last_message_at_ms || 0) - (a.last_message_at_ms || 0);

/** Conversas de um abrigo (uso da equipe), em tempo real. */
export const subscribeClubThreads = (clubId, onData, onError) => (
  subscribeList(query(collection(db, COL.chatThreads), where('club_id', '==', clubId)), newestFirst, onData, onError)
);

/** Conversas da pessoa com os abrigos, em tempo real. */
export const subscribeMyClubThreads = (userId, onData, onError) => (
  subscribeList(query(collection(db, COL.chatThreads), where('user_id', '==', userId)), newestFirst, onData, onError)
);

/** Mensagens de uma conversa, em tempo real e na ordem em que foram escritas. */
export const subscribeClubMessages = (threadId, onData, onError) => (
  subscribeList(
    collection(db, COL.chatThreads, threadId, COL.chatMessages),
    (a, b) => (a.created_at_ms || 0) - (b.created_at_ms || 0),
    onData,
    onError,
  )
);
