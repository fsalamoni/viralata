/**
 * @fileoverview Serviço de Interesses de Adoção — coleção `adoption_interests`
 * ID determinístico: `{petId}_{userId}`
 */
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs,
  collection, query, where, orderBy, serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { createNotification, NOTIFICATION_TYPE } from '@/core/services/notificationService';
import { getPetById, updatePet } from './petService';

const COLLECTION = 'adoption_interests';

function interestId(petId, userId) {
  return `${petId}_${userId}`;
}

/** Registra o interesse de um adotante em um pet. */
export async function createInterest(petId, userId, actor, formAnswers = null, applicantForm = null) {
  if (!db || !petId || !userId) throw new Error('Dados inválidos');
  const id = interestId(petId, userId);
  const ref = doc(db, COLLECTION, id);
  const existing = await getDoc(ref);
  if (existing.exists()) return existing.data();

  const pet = await getPetById(petId);
  if (!pet) throw new Error('Pet não encontrado');

  // Guard: usuário não pode demonstrar interesse no próprio pet (causa
  // loops de UI — o dono aparece na própria lista de interessados e o botão
  // "Conversar" tenta abrir chat consigo mesmo).
  if (pet.owner_id && pet.owner_id === userId) {
    throw new Error('Você é o responsável por este pet. Demonstre interesse apenas em pets de outros usuários.');
  }

  // search_keywords: tokens normalizados do nome do adotante para busca
  //firestore. Equivalente ao normalizeText() do search domain.
  const rawName = actor?.displayName || '';
  const nameTokens = rawName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/g)
    .filter((t) => t && t.length > 1);

  const payload = {
    pet_id: petId,
    user_id: userId,
    user_name: rawName,
    user_photo: actor?.photoURL || '',
    // TASK-048.1: applicant_* para compatibilidade com search domain (adopter entity)
    applicant_name: rawName,
    // shelter_club_id: multi-tenant isolation para search queries
    shelter_club_id: pet.shelter_club_id || null,
    status: 'pending',
    created_at: serverTimestamp(),
    // TASK-048.1: search_keywords para array-contains queries no Firestore nativo
    search_keywords: rawName ? nameTokens : [],
  };
  // Respostas do formulário de adoção montado na plataforma (item 5). Só grava
  // quando há de fato respostas — mantém o documento enxuto para pets sem form.
  if (formAnswers && typeof formAnswers === 'object' && Object.keys(formAnswers).length > 0) {
    payload.form_answers = formAnswers;
  }
  // Contato, moradia e motivo informados em "Quero adotar".
  if (applicantForm) payload.applicant_form = applicantForm;

  await setDoc(ref, payload);

  // Notifica o dono do pet
  await createNotification({
    userId: pet.owner_id,
    title: 'Novo interesse em adoção!',
    message: `${actor?.displayName || 'Alguém'} demonstrou interesse em ${pet.title || pet.name || 'seu pet'}.`,
    type: NOTIFICATION_TYPE.ADOPTION_INTEREST,
    link: `/pets/${petId}?tab=interests`,
    actor: { uid: userId, displayName: actor?.displayName },
  });

  await createAuditLog({ action: 'adoption_interest_registered', actor, details: { pet_id: petId } });
  return { id, pet_id: petId, user_id: userId, status: 'pending' };
}

/** Lista todos os interessados em um pet (visão do dono). */
export async function getInterestsByPet(petId) {
  if (!db || !petId) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTION), where('pet_id', '==', petId), orderBy('created_at', 'asc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Lista todos os interesses de um adotante. */
export async function getInterestsByUser(userId) {
  if (!db || !userId) return [];
  const snap = await getDocs(
    query(collection(db, COLLECTION), where('user_id', '==', userId), orderBy('created_at', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Verifica se um usuário já demonstrou interesse em um pet. */
export async function hasInterest(petId, userId) {
  if (!db || !petId || !userId) return false;
  const snap = await getDoc(doc(db, COLLECTION, interestId(petId, userId)));
  return snap.exists();
}

/**
 * Remove o interesse do próprio usuário em um pet. Idempotente: se o
 * documento já não existir, retorna sem erro. Mantém o pet visível no feed
 * (a remoção do interesse só limpa o registro na coleção `adoption_interests`).
 */
export async function deleteInterest(petId, userId) {
  if (!db || !petId || !userId) throw new Error('Dados inválidos.');
  await deleteDoc(doc(db, COLLECTION, interestId(petId, userId)));
  await createAuditLog({
    action: 'adoption_interest_deleted',
    actor: { uid: userId },
    details: { pet_id: petId },
  });
}

/** Atualiza o status de um interesse (aprovado, rejeitado, chat aberto). */
export async function updateInterestStatus(petId, userId, status, actor, options = {}) {
  if (!db) throw new Error('Firebase não disponível');
  const id = interestId(petId, userId);
  await updateDoc(doc(db, COLLECTION, id), { status, updated_at: serverTimestamp() });

  // Ao abrir uma conversa com um candidato, o pet entra em processo de adoção.
  if (status === 'chat_opened') {
    const pet = await getPetById(petId);
    if (pet?.status === 'available') {
      await updatePet(petId, { status: 'in_process' }, actor);
    }
  }

  const notifType = status === 'rejected' ? NOTIFICATION_TYPE.ADOPTION_REJECTED : NOTIFICATION_TYPE.ADOPTION_MATCH;
  const message = status === 'rejected'
    ? 'Infelizmente seu interesse não foi selecionado desta vez.'
    : 'Boa notícia! O responsável pelo pet quer conversar com você.';
  const notificationLink = status === 'rejected'
    ? '/feed'
    : (options.conversationId ? `/chat?c=${options.conversationId}` : '/chat');

  await createNotification({
    userId,
    title: status === 'rejected' ? 'Interesse não selecionado' : 'Interesse aprovado!',
    message,
    type: notifType,
    link: notificationLink,
    actor: { uid: actor?.uid, displayName: actor?.displayName },
  });

  // TASK-351: targetUserId = voluntário/adotante cujo interesse foi atualizado
  await createAuditLog({ action: 'interest_status_updated', actor, targetUserId: userId, details: { pet_id: petId, status } });
}
