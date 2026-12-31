/**
 * Feiras de adoção do abrigo: `clubs/{clubId}/exhibitions/{id}`, `/shifts` e
 * `/post_event_log`. A página pública lê a cópia `exhibitions_public`, que o
 * servidor atualiza a cada gravação (`functions/publicMirrors.js`).
 */
import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc,
  query, where, orderBy, limit, serverTimestamp, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { safeCreateAuditLog } from '@/core/services/auditService';
import { notifyUsers } from '@/core/services/notificationService';
import { eventWhen } from '@/core/utils/time';
import { updatePet } from '@/modules/pets/services/petService';
import { addTimelineEvent } from '@/modules/shelter/services/timelineService';
import { listParticipations } from '@/modules/shelter/services/volunteerParticipationService';
import {
  DESTINATION_PET_STATUS,
  POST_EVENT_DESTINATION_LABELS,
  createExhibitionSchema,
  createShiftSchema,
  exhibitionPetIdsSchema,
  externalPetSchema,
  formatExhibitionDateTime,
  isExhibitionTerminal,
  petDestinationSchema,
  updateExhibitionSchema,
} from '@/modules/shelter/domain/operational/exhibition';

const VOLUNTEER_LINK = '/perfil/voluntario#shifts';

const exhibitionsCol = (clubId) => collection(db, 'clubs', clubId, 'exhibitions');
const exhibitionRef = (clubId, id) => doc(db, 'clubs', clubId, 'exhibitions', id);
const shiftsCol = (clubId, id) => collection(db, 'clubs', clubId, 'exhibitions', id, 'shifts');
const logsCol = (clubId, id) => collection(db, 'clubs', clubId, 'exhibitions', id, 'post_event_log');
const participationRef = (clubId, id) => doc(db, 'clubs', clubId, 'volunteer_participations', id);
const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

function requireActor(actor) {
  if (!db) throw new Error('Sem conexão com o banco de dados. Tente de novo.');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');
}

const stamp = (actor) => ({ updated_at: serverTimestamp(), updated_by_uid: actor.uid });

const audit = (action, actor, clubId, exhibitionId, details = {}) => safeCreateAuditLog({
  action, actor, details: { exhibition_id: exhibitionId, shelter_club_id: clubId, ...details },
}).catch((err) => logger.warn('exhibitionService.audit', { action, err: String(err) }));

// ─── Leitura ────────────────────────────────────────────────────────────

export async function listExhibitions(clubId, { fromDate, maxResults = 100 } = {}) {
  if (!db) return [];
  if (!clubId) throw new Error('clubId é obrigatório');
  return rows(await getDocs(query(
    exhibitionsCol(clubId),
    ...(fromDate ? [where('datetime_start', '>=', fromDate)] : []),
    orderBy('datetime_start', 'desc'),
    limit(maxResults),
  )));
}

export async function getExhibition(clubId, exhibitionId) {
  if (!db || !clubId || !exhibitionId) return null;
  const snap = await getDoc(exhibitionRef(clubId, exhibitionId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

async function loadOpen(clubId, exhibitionId) {
  const current = await getExhibition(clubId, exhibitionId);
  if (!current) throw new Error('Feira não encontrada.');
  if (isExhibitionTerminal(current.status)) throw new Error('Esta feira já foi encerrada ou cancelada.');
  return current;
}

export async function listShifts(clubId, exhibitionId) {
  if (!db) return [];
  const snap = await getDocs(query(shiftsCol(clubId, exhibitionId), orderBy('start_at', 'asc'), limit(200)));
  return rows(snap).filter((s) => !s.deleted_at);
}

export async function listPostEventLogs(clubId, exhibitionId) {
  if (!db) return [];
  return rows(await getDocs(query(logsCol(clubId, exhibitionId), orderBy('logged_at', 'desc'), limit(500))));
}

// ─── Feira ──────────────────────────────────────────────────────────────

export async function createExhibition(clubId, input, actor) {
  requireActor(actor);
  const parsed = createExhibitionSchema.parse({
    ...input,
    shelter_club_id: clubId,
    organizer_uid: actor.uid,
    organizer_name: actor.displayName || undefined,
  });
  const ref = await addDoc(exhibitionsCol(clubId), {
    ...parsed,
    organizer_name: parsed.organizer_name || null,
    description: parsed.description || null,
    notes: parsed.notes || null,
    co_organizers_uids: [],
    status: 'scheduled',
    pet_ids: [],
    external_pets: [],
    created_at: serverTimestamp(),
    created_by_uid: actor.uid,
    ...stamp(actor),
  });
  await audit('exhibition_created', actor, clubId, ref.id, { title: parsed.title, datetime_start: parsed.datetime_start });
  return ref.id;
}

const enrolledIn = async (clubId, exhibitionId) => (await listParticipations(clubId, { exhibitionId })).filter((p) => !p.check_in);
const later = (iso, ms) => new Date(new Date(iso).getTime() + ms).toISOString();

/** Mudou a data: as escalas e quem já confirmou vão junto, e a pessoa é avisada. */
export async function updateExhibition(clubId, exhibitionId, patch, actor) {
  requireActor(actor);
  const parsed = updateExhibitionSchema.parse(patch);
  const current = await loadOpen(clubId, exhibitionId);
  const next = { ...current, ...parsed };
  if (new Date(next.datetime_end) <= new Date(next.datetime_start)) throw new Error('O fim precisa ser depois do começo.');

  const moved = new Date(next.datetime_start) - new Date(current.datetime_start);
  const batch = writeBatch(db);
  batch.update(exhibitionRef(clubId, exhibitionId), { ...parsed, ...stamp(actor) });
  let enrolled = [];
  if (moved) {
    enrolled = await enrolledIn(clubId, exhibitionId);
    (await listShifts(clubId, exhibitionId)).forEach((s) => batch.update(doc(shiftsCol(clubId, exhibitionId), s.id), {
      start_at: later(s.start_at, moved), end_at: later(s.end_at, moved), updated_at: serverTimestamp(),
    }));
    enrolled.forEach((p) => batch.update(participationRef(clubId, p.id), {
      event_date: later(p.event_date, moved), updated_at: serverTimestamp(),
    }));
  }
  await batch.commit();

  await notifyUsers(enrolled.map((p) => p.volunteer_uid), {
    title: 'Feira mudou de data',
    message: `${next.title} agora é ${eventWhen(next.datetime_start, next.datetime_end)}. Se não puder ir, cancele sua escala.`,
    link: VOLUNTEER_LINK,
    actor,
  });
  await audit('exhibition_updated', actor, clubId, exhibitionId, { fields_updated: Object.keys(parsed) });
}

/** Cancela e libera quem já tinha confirmado, com aviso. */
export async function cancelExhibition(clubId, exhibitionId, reason, actor) {
  requireActor(actor);
  const current = await loadOpen(clubId, exhibitionId);
  const enrolled = await enrolledIn(clubId, exhibitionId);
  const batch = writeBatch(db);
  batch.update(exhibitionRef(clubId, exhibitionId), {
    status: 'cancelled',
    cancelled_at: new Date().toISOString(),
    cancelled_by_uid: actor.uid,
    cancellation_reason: String(reason || '').trim().slice(0, 500),
    ...stamp(actor),
  });
  enrolled.forEach((p) => batch.delete(participationRef(clubId, p.id)));
  await batch.commit();

  await notifyUsers(enrolled.map((p) => p.volunteer_uid), {
    title: 'Feira cancelada',
    message: `O abrigo cancelou ${current.title}, que seria ${eventWhen(current.datetime_start, current.datetime_end)}.`,
    link: VOLUNTEER_LINK,
    actor,
  });
  await audit('exhibition_cancelled', actor, clubId, exhibitionId, { reason });
}

/**
 * Encerra a feira com o destino de cada animal, ou corrige os destinos de uma já
 * encerrada. Para os pets do abrigo que mudaram de destino, o histórico ganha um
 * registro, e a situação acompanha (adotado sai da lista de adoção).
 * @returns {Promise<string[]>} pets cuja situação não pôde ser atualizada
 */
export async function closeExhibition(clubId, exhibitionId, destinations, actor) {
  requireActor(actor);
  const parsed = destinations.map((d) => petDestinationSchema.parse(d));
  const current = await getExhibition(clubId, exhibitionId);
  if (!current) throw new Error('Feira não encontrada.');
  if (current.status === 'cancelled') throw new Error('Esta feira foi cancelada.');

  const before = new Map((await listPostEventLogs(clubId, exhibitionId)).map((l) => [l.pet_id, l]));
  const changed = parsed.filter((d) => {
    const old = before.get(d.pet_id);
    return old?.destination !== d.destination || (old?.notes || '') !== (d.notes || '');
  });

  const now = new Date().toISOString();
  const batch = writeBatch(db);
  changed.forEach((d) => batch.set(doc(logsCol(clubId, exhibitionId), before.get(d.pet_id)?.id || encodeURIComponent(d.pet_id)), {
    ...d,
    notes: d.notes || null,
    shelter_club_id: clubId,
    exhibition_id: exhibitionId,
    logged_at: now,
    logged_by_uid: actor.uid,
    logged_by_name: actor.displayName || null,
    updated_at: serverTimestamp(),
  }));
  batch.update(exhibitionRef(clubId, exhibitionId), { status: 'completed', ...stamp(actor) });
  await batch.commit();

  const failed = [];
  await Promise.all(changed.filter((d) => d.pet_origin === 'internal').map(async (d) => {
    const was = before.get(d.pet_id)?.destination;
    if (was !== d.destination) {
      const status = DESTINATION_PET_STATUS[d.destination] || (DESTINATION_PET_STATUS[was] && 'available');
      try {
        if (status) await updatePet(d.pet_id, { status }, actor);
      } catch (err) {
        logger.warn('exhibitionService.closeExhibition', { petId: d.pet_id, err: String(err) });
        failed.push(d.pet_id);
      }
    }
    await addTimelineEvent(d.pet_id, {
      type: 'note',
      event_date: now,
      data: {
        text: [`Feira "${current.title}": ${POST_EVENT_DESTINATION_LABELS[d.destination].toLowerCase()}`, d.notes].filter(Boolean).join('. ').slice(0, 1000),
        visibility: 'internal',
      },
    }, { uid: actor.uid, displayName: actor.displayName }, { shelterClubId: clubId })
      .catch((err) => logger.warn('exhibitionService.closeExhibition', { petId: d.pet_id, err: String(err) }));
  }));
  await audit(current.status === 'completed' ? 'exhibition_post_event_logged' : 'exhibition_completed', actor, clubId, exhibitionId, {
    destinations: Object.fromEntries(changed.map((d) => [d.pet_id, d.destination])),
  });
  return failed;
}

// ─── Animais ────────────────────────────────────────────────────────────

/** Troca a lista de pets do abrigo de uma vez. */
export async function setExhibitionPets(clubId, exhibitionId, petIds, actor) {
  requireActor(actor);
  const ids = exhibitionPetIdsSchema.parse([...new Set(petIds)]);
  const before = (await loadOpen(clubId, exhibitionId)).pet_ids || [];
  await updateDoc(exhibitionRef(clubId, exhibitionId), { pet_ids: ids, ...stamp(actor) });
  const added = ids.filter((p) => !before.includes(p));
  const removed = before.filter((p) => !ids.includes(p));
  if (added.length) await audit('exhibition_pet_added', actor, clubId, exhibitionId, { pet_ids: added });
  if (removed.length) await audit('exhibition_pet_removed', actor, clubId, exhibitionId, { pet_ids: removed });
}

export async function addExternalPet(clubId, exhibitionId, input, actor) {
  requireActor(actor);
  const pet = externalPetSchema.parse({ ...input, pet_id: `fora_${doc(exhibitionsCol(clubId)).id}` });
  const current = await loadOpen(clubId, exhibitionId);
  await updateDoc(exhibitionRef(clubId, exhibitionId), {
    external_pets: [...(current.external_pets || []), pet], ...stamp(actor),
  });
  await audit('exhibition_pet_added', actor, clubId, exhibitionId, { pet_id: pet.pet_id, pet_origin: 'external' });
}

export async function removeExternalPet(clubId, exhibitionId, petId, actor) {
  requireActor(actor);
  const current = await loadOpen(clubId, exhibitionId);
  await updateDoc(exhibitionRef(clubId, exhibitionId), {
    external_pets: (current.external_pets || []).filter((p) => p.pet_id !== petId), ...stamp(actor),
  });
  await audit('exhibition_pet_removed', actor, clubId, exhibitionId, { pet_id: petId, pet_origin: 'external' });
}

// ─── Escalas ────────────────────────────────────────────────────────────

/** A primeira escala já marca que a feira precisa de voluntários. */
export async function createShift(clubId, exhibitionId, input, actor) {
  requireActor(actor);
  const parsed = createShiftSchema.parse(input);
  const current = await loadOpen(clubId, exhibitionId);
  const ref = await addDoc(shiftsCol(clubId, exhibitionId), {
    ...parsed,
    notes: parsed.notes || null,
    shelter_club_id: clubId,
    exhibition_id: exhibitionId,
    slots_filled: 0,
    created_at: serverTimestamp(),
    created_by_uid: actor.uid,
    updated_at: serverTimestamp(),
  });
  if (!current.requires_volunteers) {
    await updateDoc(exhibitionRef(clubId, exhibitionId), { requires_volunteers: true, ...stamp(actor) });
  }
  await audit('exhibition_shift_created', actor, clubId, exhibitionId, { shift_id: ref.id, role: parsed.role });
  return ref.id;
}

export async function setShiftSlots(clubId, exhibitionId, shiftId, slots, actor) {
  requireActor(actor);
  const ref = doc(shiftsCol(clubId, exhibitionId), shiftId);
  const filled = (await getDoc(ref)).data()?.slots_filled || 0;
  if (!Number.isInteger(slots) || slots < Math.max(1, filled)) {
    throw new Error(filled ? `Já há ${filled} de confirmados. As vagas não podem ser menos que isso.` : 'Informe ao menos uma vaga.');
  }
  await updateDoc(ref, { slots_total: slots, updated_at: serverTimestamp() });
  await audit('exhibition_shift_updated', actor, clubId, exhibitionId, { shift_id: shiftId, slots_total: slots });
}

export async function deleteShift(clubId, exhibitionId, shift, actor) {
  requireActor(actor);
  const enrolled = (await enrolledIn(clubId, exhibitionId)).filter((p) => p.shift_id === shift.id);
  const batch = writeBatch(db);
  batch.update(doc(shiftsCol(clubId, exhibitionId), shift.id), { deleted_at: new Date().toISOString(), slots_filled: 0 });
  enrolled.forEach((p) => batch.delete(participationRef(clubId, p.id)));
  await batch.commit();

  await notifyUsers(enrolled.map((p) => p.volunteer_uid), {
    title: 'Escala cancelada',
    message: `O abrigo cancelou a escala de ${formatExhibitionDateTime(shift.start_at)}. Veja outras vagas abertas.`,
    link: VOLUNTEER_LINK,
    actor,
  });
  await audit('exhibition_shift_deleted', actor, clubId, exhibitionId, { shift_id: shift.id });
}
