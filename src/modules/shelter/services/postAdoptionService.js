/**
 * Acompanhamento depois da adoção: `clubs/{clubId}/post_adoption/{applicationId}`.
 *
 * O registro é criado por `adoptionService.completeAdoption`, no mesmo lote que
 * conclui o pedido. A família responde às etapas e pode pedir a devolução; o
 * abrigo lê as respostas e confirma a volta do pet. O aviso no dia de cada
 * etapa sai do servidor, em `functions/postAdoptionReminders.js`.
 */
import {
  collection, deleteField, doc, getDoc, getDocs, limit, query, serverTimestamp, updateDoc, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { todayISO } from '@/core/utils/time';
import { createAuditLog } from '@/core/services/auditService';
import { createNotification, notifyUsers, NOTIFICATION_TYPE } from '@/core/services/notificationService';
import { CLUB_PERMISSION } from '@/modules/organizations/domain/constants';
import { listClubStaffIds } from '@/modules/organizations/services/clubStaffService';
import { createDevolution, listAdoptersHistory, updateAdopterHistory } from '@/modules/pets/services/petHistoryService';
import { ensureCanMutatePet } from '@/modules/pets/services/petService';
import { checkInMoodLabel, checkInSchema } from '@/modules/shelter/domain/operational/postAdoption';
import { addTimelineEvent } from '@/modules/shelter/services/timelineService';

const postRef = (clubId, id) => doc(db, 'clubs', clubId, 'post_adoption', id);
const shelterLink = (clubId) => `/organizacoes/${clubId}/admin?tab=applications`;

async function requirePost(clubId, id, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');
  const snap = await getDoc(postRef(clubId, id));
  if (!snap.exists()) throw new Error('Acompanhamento não encontrado.');
  const post = { id: snap.id, ...snap.data() };
  if (post.status !== 'active') throw new Error('Este acompanhamento já foi encerrado.');
  return post;
}

async function notifyStaff(clubId, notice) {
  const ids = await listClubStaffIds(clubId, CLUB_PERMISSION.ANIMALS);
  await notifyUsers(ids, { type: NOTIFICATION_TYPE.GENERIC, link: shelterLink(clubId), ...notice });
}

export async function getPostAdoption(clubId, id) {
  if (!db || !clubId || !id) return null;
  const snap = await getDoc(postRef(clubId, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/** Todos os acompanhamentos do abrigo. */
export async function listPostAdoptions(clubId, { maxResults = 300 } = {}) {
  if (!db || !clubId) return [];
  const snap = await getDocs(query(collection(db, 'clubs', clubId, 'post_adoption'), limit(maxResults)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** A família conta como o pet está. */
export async function submitCheckIn(clubId, id, stepIndex, input, actor) {
  const post = await requirePost(clubId, id, actor);
  if (post.adopter_uid !== actor.uid) throw new Error('Só quem adotou pode responder.');
  const answer = checkInSchema.parse(input);

  await updateDoc(postRef(clubId, id), {
    [`check_ins.${stepIndex}`]: { ...answer, at: new Date().toISOString() },
    updated_at: serverTimestamp(),
  });

  const pet = post.pet_name || 'pet';
  await notifyStaff(clubId, {
    title: answer.mood === 'help' ? `Ajuda com ${pet}` : `Notícias de ${pet}`,
    message: `${post.adopter_name || 'A família'}: ${[checkInMoodLabel(answer.mood), answer.note].filter(Boolean).join('. ')}`,
    actor,
  });
}

/** A família pede para devolver. O pet só muda de situação quando o abrigo confirma. */
export async function requestReturn(clubId, id, reason, actor) {
  const post = await requirePost(clubId, id, actor);
  if (post.adopter_uid !== actor.uid) throw new Error('Só quem adotou pode pedir a devolução.');
  const text = String(reason || '').trim();
  if (text.length < 3) throw new Error('Conte o motivo da devolução.');

  await updateDoc(postRef(clubId, id), {
    return_requested_at: new Date().toISOString(),
    return_reason: text.slice(0, 1000),
    updated_at: serverTimestamp(),
  });
  await notifyStaff(clubId, {
    title: `Pedido de devolução de ${post.pet_name || 'pet'}`,
    message: `${post.adopter_name || 'A família'} precisa devolver o pet: ${text}`,
    actor,
  });
}

/** A família mudou de ideia e fica com o pet. */
export async function cancelReturnRequest(clubId, id, actor) {
  const post = await requirePost(clubId, id, actor);
  await updateDoc(postRef(clubId, id), {
    return_requested_at: deleteField(),
    return_reason: deleteField(),
    updated_at: serverTimestamp(),
  });
  await notifyStaff(clubId, {
    title: `${post.pet_name || 'O pet'} vai ficar`,
    message: `${post.adopter_name || 'A família'} desistiu da devolução.`,
    actor,
  });
}

/** Encerra a adoção no histórico do pet e registra a devolução. */
async function recordReturn(post, reason, actor) {
  const today = todayISO();
  const adoption = (await listAdoptersHistory(post.pet_id)).find((r) => r.adopter_uid === post.adopter_uid && !r.end_date);
  if (adoption) await updateAdopterHistory(post.pet_id, adoption.id, { status: 'returned', end_date: today }, actor);
  await createDevolution(post.pet_id, {
    reason: `Voltou ao abrigo. ${reason}`.trim(),
    reason_category: 'other',
    devolution_date: today,
    returned_by_uid: post.adopter_uid,
    returned_by_name: post.adopter_name || null,
  }, actor);
}

/** O abrigo recebe o pet de volta: ele volta para a busca e o acompanhamento termina. */
export async function confirmReturn(clubId, id, reason, actor) {
  const post = await requirePost(clubId, id, actor);
  await ensureCanMutatePet(post.pet_id, actor);

  const returnReason = String(reason || post.return_reason || '').trim().slice(0, 1000);
  const batch = writeBatch(db);
  batch.update(postRef(clubId, id), {
    status: 'returned',
    returned_at: new Date().toISOString(),
    return_reason: returnReason || null,
    updated_at: serverTimestamp(),
  });
  batch.update(doc(db, 'pets', post.pet_id), {
    status: 'available',
    status_changed_at: new Date().toISOString(),
    adopted_at: null,
    adopted_by: null,
    updated_at: serverTimestamp(),
  });
  await batch.commit();
  // A volta já valeu: falha no histórico não pode parecer erro para a equipe.
  await recordReturn(post, returnReason, actor)
    .catch((err) => logger.warn('postAdoptionService.confirmReturn', { msg: 'histórico do pet', err: String(err) }));

  await addTimelineEvent(
    post.pet_id,
    {
      type: 'status_change',
      event_date: new Date().toISOString(),
      data: { from_status: 'adopted', to_status: 'available', reason: 'Voltou ao abrigo' },
      recorded_by_name: actor.displayName,
    },
    { uid: actor.uid, displayName: actor.displayName },
    { shelterClubId: clubId },
  ).catch((err) => logger.warn('postAdoptionService.confirmReturn', { msg: 'timeline', err: String(err) }));
  await createNotification({
    userId: post.adopter_uid,
    title: `${post.pet_name || 'O pet'} voltou ao abrigo`,
    message: 'O abrigo registrou a volta. Agradecemos o cuidado que você teve.',
    type: NOTIFICATION_TYPE.GENERIC,
    link: `/adocoes/${clubId}/${id}`,
    actor,
  });
  await createAuditLog({
    action: 'post_adoption_returned',
    actor,
    details: { post_adoption_id: id, pet_id: post.pet_id, shelter_club_id: clubId },
  }).catch(() => {});
}
