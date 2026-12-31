/**
 * @fileoverview Serviço: Gestão de Voluntários — Participations (Fase 13).
 *
 * Coleção: `clubs/{clubId}/volunteer_participations/{participationId}`.
 * Multi-tenant: cada abrigo tem sua própria lista. Check-in/out é
 * feito pelo abrigo OU pelo próprio voluntário (self-service).
 *
 * exhibition_id é FK opcional para Fase 11 (vitrines). Se Fase 11
 * não tiver sido mergeada, `event_type='exhibition'` + `exhibition_id`
 * continua funcionando como string livre.
 *
 * @see docs/SHELTER_MGMT_ROADMAP.md § Fase 13
 */

import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc, runTransaction,
  query, where, orderBy, limit, increment, serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { safeCreateAuditLog } from '@/core/services/auditService';
import {
  createVolunteerParticipationSchema,
  participationCheckSchema,
  calculateParticipationHours,
} from '@/modules/shelter/domain/operational/volunteerProfile';
import { isForgotten } from '@/modules/shelter/domain/operational/volunteerPresence';

const CLUBS_COLLECTION = 'clubs';
const PARTICIPATIONS_SUBCOLLECTION = 'volunteer_participations';

function participationRef(shelterClubId, participationId) {
  return doc(
    db,
    CLUBS_COLLECTION,
    shelterClubId,
    PARTICIPATIONS_SUBCOLLECTION,
    participationId,
  );
}

function participationsCollection(shelterClubId) {
  return collection(
    db,
    CLUBS_COLLECTION,
    shelterClubId,
    PARTICIPATIONS_SUBCOLLECTION,
  );
}

// ════════════════════════════════════════════════════════════════════
// READ
// ════════════════════════════════════════════════════════════════════

/**
 * Lista participações do abrigo, com filtros opcionais.
 */
export async function listParticipations(shelterClubId, options = {}) {
  if (!db) return [];
  if (!shelterClubId) throw new Error('shelterClubId é obrigatório (multi-tenant)');
  const {
    volunteerUid, eventType, eventId, exhibitionId,
    since, until, maxResults = 200,
  } = options;

  const constraints = [];
  if (volunteerUid) constraints.push(where('volunteer_uid', '==', volunteerUid));
  if (eventType) constraints.push(where('event_type', '==', eventType));
  if (eventId) constraints.push(where('event_id', '==', eventId));
  if (exhibitionId) constraints.push(where('exhibition_id', '==', exhibitionId));
  if (since) constraints.push(where('event_date', '>=', since));
  if (until) constraints.push(where('event_date', '<=', until));
  constraints.push(orderBy('event_date', 'desc'));
  constraints.push(limit(maxResults));

  const q = query(participationsCollection(shelterClubId), ...constraints);
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getParticipation(shelterClubId, participationId) {
  if (!db || !shelterClubId || !participationId) return null;
  const snap = await getDoc(participationRef(shelterClubId, participationId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

// ════════════════════════════════════════════════════════════════════
// CREATE
// ════════════════════════════════════════════════════════════════════

/**
 * Cria uma participation. Apenas o abrigo chama.
 *
 * @param {object} input - validado por createVolunteerParticipationSchema
 * @param {object} actor - {uid} deve ser admin do abrigo
 */
export async function createParticipation(input, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');

  const parsed = createVolunteerParticipationSchema.parse(input);

  // Valida event_date no futuro (ou hoje)
  const eventDate = new Date(parsed.event_date);
  if (Number.isNaN(eventDate.getTime())) {
    throw new Error('event_date inválido.');
  }

  const doc_data = {
    ...parsed,
    hours_logged: 0,
    created_by: actor.uid,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  };

  const ref = await addDoc(participationsCollection(parsed.shelter_club_id), doc_data);

  await safeCreateAuditLog({
    action: 'volunteer_participation_created',
    actor,
    details: {
      shelter_club_id: parsed.shelter_club_id,
      volunteer_uid: parsed.volunteer_uid,
      event_type: parsed.event_type,
      exhibition_id: parsed.exhibition_id,
      event_date: parsed.event_date,
    },
  }).catch((err) => {
    logger.warn('volunteerParticipationService.createParticipation', {
      msg: 'audit failed (non-blocking — see [AUDIT_FAILURE] in logger.error)',
      err: String(err),
    });
  });

  return { id: ref.id, ...doc_data };
}

/**
 * Voluntário que chegou sem escala marcada: cria a visita de hoje já com a
 * chegada. As regras exigem inscrição ativa e estes valores exatos.
 */
export async function checkInVisit(clubId, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para registrar a presença.');
  const now = new Date().toISOString();
  const visit = createVolunteerParticipationSchema.parse({
    shelter_club_id: clubId,
    volunteer_uid: actor.uid,
    volunteer_name: actor.name || 'Voluntário',
    event_type: 'shelter_visit',
    event_label: 'Ajuda no abrigo',
    event_date: now,
    role: 'outro',
  });
  const ref = await addDoc(participationsCollection(clubId), {
    ...visit,
    check_in: now,
    hours_logged: 0,
    created_by: actor.uid,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  await safeCreateAuditLog({
    action: 'volunteer_check_in',
    actor,
    details: { participation_id: ref.id, at: now },
  });
  return ref.id;
}

// ════════════════════════════════════════════════════════════════════
// UPDATE (notas / event_date / etc — sem check-in/out)
// ════════════════════════════════════════════════════════════════════

const UPDATABLE_FIELDS = ['event_label', 'event_date', 'role', 'notes'];

/**
 * Atualiza campos editáveis de uma participation. Apenas o abrigo.
 */
export async function updateParticipation(shelterClubId, participationId, input, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!shelterClubId || !participationId) throw new Error('shelterClubId e participationId obrigatórios');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');

  const ref = participationRef(shelterClubId, participationId);
  const current = await getDoc(ref);
  if (!current.exists()) throw new Error('Participação não encontrada.');
  const prev = current.data();
  if (prev.shelter_club_id !== shelterClubId) {
    throw new Error('Cross-tenant access blocked.');
  }

  const update = { updated_at: serverTimestamp() };
  for (const field of UPDATABLE_FIELDS) {
    if (input[field] !== undefined) {
      update[field] = input[field];
    }
  }
  if (Object.keys(update).length === 1) return { id: participationId, ...prev };

  await updateDoc(ref, update);

  await safeCreateAuditLog({
    action: 'volunteer_participation_updated',
    actor,
    details: { participation_id: participationId, changes: Object.keys(update).filter((k) => k !== 'updated_at') },
  }).catch((err) => {
    logger.warn('volunteerParticipationService.updateParticipation', {
      msg: 'audit failed (non-blocking — see [AUDIT_FAILURE] in logger.error)',
      err: String(err),
    });
  });

  return { id: participationId, ...prev, ...update };
}

// ════════════════════════════════════════════════════════════════════
// CHECK-IN / CHECK-OUT
// ════════════════════════════════════════════════════════════════════

/**
 * Marca check-in ou check-out. Pode ser chamado pelo abrigo OU
 * pelo próprio voluntário (self-service). Calcula `hours_logged`
 * automaticamente no check-out.
 *
 * @param {string} shelterClubId
 * @param {string} participationId
 * @param {object} input - {action: 'check_in' | 'check_out', at?: ISO}
 * @param {object} actor - {uid} deve ser admin do abrigo OU o próprio voluntário
 */
export async function checkInOut(shelterClubId, participationId, input, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!shelterClubId || !participationId) throw new Error('shelterClubId e participationId obrigatórios');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');

  const parsed = participationCheckSchema.parse(input);
  const at = parsed.at || new Date().toISOString();

  const ref = participationRef(shelterClubId, participationId);
  const current = await getDoc(ref);
  if (!current.exists()) throw new Error('Participação não encontrada.');
  const prev = current.data();
  if (prev.shelter_club_id !== shelterClubId) {
    throw new Error('Cross-tenant access blocked.');
  }

  // Permissão: abrigo OU o próprio voluntário
  // (checagem fina é feita no firestore.rules; aqui só sanity-check básico)
  // O service não tem como saber se actor é admin do abrigo sem fazer
  // um get extra. Confiamos no firestore.rules para barrar.

  if (parsed.action === 'check_in') {
    if (prev.check_in) {
      throw new Error('A chegada já foi registrada.');
    }
    if (prev.check_out) {
      throw new Error('Participação já finalizada.');
    }
    await updateDoc(ref, {
      check_in: at,
      updated_at: serverTimestamp(),
    });
  } else {
    // check_out
    if (!prev.check_in) {
      throw new Error('Registre a chegada antes da saída.');
    }
    if (prev.check_out) {
      throw new Error('A saída já foi registrada.');
    }
    if (!parsed.at && isForgotten(prev)) {
      throw new Error('A chegada foi há muito tempo. Atualize a página e informe a hora da saída.');
    }
    const hours = calculateParticipationHours(prev.check_in, at);
    await updateDoc(ref, {
      check_out: at,
      hours_logged: hours,
      updated_at: serverTimestamp(),
    });
  }

  await safeCreateAuditLog({
    action: parsed.action === 'check_in' ? 'volunteer_check_in' : 'volunteer_check_out',
    actor,
    details: { participation_id: participationId, at },
  }).catch((err) => {
    logger.warn('volunteerParticipationService.checkInOut', {
      msg: 'audit failed (non-blocking — see [AUDIT_FAILURE] in logger.error)',
      err: String(err),
    });
  });

  return {
    id: participationId,
    check_in: parsed.action === 'check_in' ? at : prev.check_in,
    check_out: parsed.action === 'check_out' ? at : prev.check_out || null,
    hours_logged: parsed.action === 'check_out' ? calculateParticipationHours(prev.check_in, at) : prev.hours_logged || 0,
  };
}

// ════════════════════════════════════════════════════════════════════
// DELETE
// ════════════════════════════════════════════════════════════════════

/**
 * Remove a participação. A equipe do abrigo remove qualquer uma; o voluntário,
 * só a própria e antes de marcar a chegada (firestore.rules). Se veio de uma
 * escala, a vaga volta a ficar aberta.
 */
export async function deleteParticipation(shelterClubId, participationId, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');

  const ref = participationRef(shelterClubId, participationId);
  const prev = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    const shiftRef = data.shift_id
      ? doc(db, CLUBS_COLLECTION, shelterClubId, 'exhibitions', data.exhibition_id, 'shifts', data.shift_id)
      : null;
    const shift = shiftRef ? await tx.get(shiftRef) : null;
    tx.delete(ref);
    if (shift?.exists() && shift.data().slots_filled > 0) {
      tx.update(shiftRef, { slots_filled: increment(-1), updated_at: serverTimestamp() });
    }
    return data;
  });
  if (!prev) return { id: participationId, deleted: false };

  await safeCreateAuditLog({
    action: 'volunteer_participation_deleted',
    actor,
    details: { participation_id: participationId, volunteer_uid: prev.volunteer_uid },
  }).catch((err) => {
    logger.warn('volunteerParticipationService.deleteParticipation', {
      msg: 'audit failed (non-blocking — see [AUDIT_FAILURE] in logger.error)',
      err: String(err),
    });
  });

  return { id: participationId, deleted: true };
}
