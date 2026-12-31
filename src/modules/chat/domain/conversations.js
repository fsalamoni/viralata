import { parseTimestamp } from '@/core/utils/timestamp';
import { CONVERSATION_TYPE } from './constants.js';

/**
 * Funções puras do domínio de chat — fáceis de testar e sem dependências do
 * Firebase. Cuidam de identidade determinística de conversas diretas, título
 * de exibição, normalização de membros e resumo da última mensagem.
 */

/** Normaliza um membro para o formato denormalizado da conversa. */
export function toMember(person) {
  if (!person) return null;
  const uid = person.uid || person.id || person.user_id;
  if (!uid) return null;
  return {
    uid,
    name: person.name || person.platform_name || person.full_name || person.displayName || 'Usuário',
    photo_url: person.photo_url || person.photoURL || '',
  };
}

/** Lista de membros sem duplicados e sem entradas inválidas. */
export function dedupeMembers(people) {
  const map = new Map();
  (people || []).forEach((p) => {
    const m = toMember(p);
    if (m && !map.has(m.uid)) map.set(m.uid, m);
  });
  return Array.from(map.values());
}

/**
 * Id determinístico de uma conversa direta entre dois usuários. Garante que
 * A→B e B→A apontem para o MESMO documento (sem duplicar conversas).
 */
export function directConversationId(uidA, uidB) {
  const a = String(uidA || '').trim();
  const b = String(uidB || '').trim();
  if (!a || !b) return null;
  return `dm_${[a, b].sort().join('__')}`;
}

/** Decide o tipo de conversa a partir da contagem de membros. */
export function conversationTypeFor(memberIds) {
  return (memberIds || []).length > 2 ? CONVERSATION_TYPE.GROUP : CONVERSATION_TYPE.DIRECT;
}

/**
 * Título de exibição da conversa para um usuário específico (`viewerId`).
 *  - Grupo: usa o título salvo ou a lista de nomes dos outros membros.
 *  - Direta: nome do outro participante.
 */
export function conversationTitle(conversation, viewerId) {
  if (!conversation) return 'Conversa';
  const others = (conversation.members || []).filter((m) => m.uid !== viewerId);
  if (conversation.type === CONVERSATION_TYPE.GROUP) {
    if (conversation.title && conversation.title.trim()) return conversation.title.trim();
    const names = others.map((m) => firstName(m.name)).filter(Boolean);
    if (names.length === 0) return 'Grupo';
    if (names.length <= 3) return names.join(', ');
    return `${names.slice(0, 3).join(', ')} +${names.length - 3}`;
  }
  return others[0]?.name || conversation.title || 'Conversa';
}

/** Outro participante de uma conversa direta (para avatar/cabeçalho). */
export function directCounterpart(conversation, viewerId) {
  if (!conversation || conversation.type === CONVERSATION_TYPE.GROUP) return null;
  return (conversation.members || []).find((m) => m.uid !== viewerId) || null;
}

/** Quem está no grupo, além de quem vê: "Ana, Bia e você". */
export function participantNames(conversation, viewerId) {
  const names = (conversation.members || []).filter((m) => m.uid !== viewerId).map((m) => firstName(m.name));
  return names.length ? `${names.join(', ')} e você` : 'Só você';
}

function firstName(name) {
  return String(name || '').trim().split(/\s+/)[0] || '';
}

/** Resumo curto da última mensagem para a lista de conversas. */
export function lastMessagePreview(conversation, viewerId) {
  const last = conversation?.last_message;
  if (!last) return 'Nenhuma mensagem ainda';
  const text = last.text?.trim() || 'Anexo';
  if (last.sender_id === viewerId) return `Você: ${text}`;
  return conversation.type === CONVERSATION_TYPE.GROUP ? `${firstName(last.sender_name)}: ${text}` : text;
}

/** Resumo guardado na conversa a partir da mensagem mais recente que sobrou. */
export function messageSummary(message) {
  if (!message) return null;
  return {
    text: message.text?.trim().slice(0, 140) || (message.attachments?.length ? 'Anexo' : ''),
    sender_id: message.sender_id,
    sender_name: message.sender_name || '',
    at_ms: message.created_at_ms,
    has_attachments: Boolean(message.attachments?.length),
  };
}

/**
 * Tem mensagem de outra pessoa depois da última leitura? Conversa antiga, sem
 * registro de leitura, conta como lida.
 */
export function isUnread(conversation, viewerId) {
  const last = conversation?.last_message;
  if (!last || !conversation.read_at_ms || last.sender_id === viewerId) return false;
  return (last.at_ms || 0) > (conversation.read_at_ms[viewerId] || 0);
}

/** Conversa com abrigo (`club_chat_threads`) no formato da lista de conversas. */
export function fromShelterThread(thread) {
  return {
    ...thread,
    type: CONVERSATION_TYPE.SHELTER,
    title: thread.club_name || 'Abrigo',
    last_message: thread.last_message
      ? { text: thread.last_message, sender_id: thread.last_message_sender_id, at_ms: thread.last_message_at_ms }
      : null,
  };
}

/** Pessoas, grupos e abrigos numa lista só, da mais recente para a mais antiga. */
export function mergeConversations(conversations, shelterThreads) {
  return [
    ...conversations,
    ...shelterThreads.filter((t) => t.last_message).map(fromShelterThread),
  ].sort((a, b) => (b.last_message_at_ms || 0) - (a.last_message_at_ms || 0));
}

function dayLabel(date) {
  const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toDateString(); };
  if (date.toDateString() === daysAgo(0)) return 'Hoje';
  if (date.toDateString() === daysAgo(1)) return 'Ontem';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: sameYear ? undefined : 'numeric' });
}

/**
 * Mensagens com o que a tela precisa: `day` quando começa outro dia e
 * `isFirst` quando é a primeira seguida da mesma pessoa.
 */
export function withDayMarks(messages) {
  let lastDay = null;
  let lastSender = null;
  return messages.map((message) => {
    const label = dayLabel(parseTimestamp(message.created_at_ms) || new Date());
    const day = label === lastDay ? null : label;
    const isFirst = Boolean(day) || message.sender_id !== lastSender;
    lastDay = label;
    lastSender = message.sender_id;
    return { message, day, isFirst };
  });
}
