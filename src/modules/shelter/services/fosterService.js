/**
 * @fileoverview Serviço: Lares Temporários (Fase 7).
 *
 * Subcoleção `clubs/{clubId}/fosters/{fosterId}`. Multi-tenant: cada
 * placement pertence a um abrigo. Snapshot do perfil do LT no momento
 * do aceite (defense-in-depth: mudanças no profile do LT não alteram
 * placements já iniciados).
 *
 * @see docs/SHELTER_MGMT_ROADMAP.md § Fase 7
 */

import {
  collection, collectionGroup, doc, getDoc, getDocs, addDoc, updateDoc,
  query, where, orderBy, serverTimestamp, limit,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { createAuditLog } from '@/core/services/auditService';
import { createNotification, notifyUsers } from '@/core/services/notificationService';
import { CLUB_PERMISSION } from '@/modules/organizations/domain/constants';
import { listClubStaffIds } from '@/modules/organizations/services/clubStaffService';
import { addTimelineEvent } from '@/modules/shelter/services/timelineService';
import {
  FOSTER_STATUS,
  createFosterPlacementSchema,
  acceptFosterPlacementSchema,
  extendFosterPlacementSchema,
  endFosterPlacementSchema,
  updateFosterAvailabilitySchema,
  assertValidFosterTransition,
} from '@/modules/shelter/domain/operational/foster';

const CLUBS_COLLECTION = 'clubs';
const FOSTERS_SUBCOLLECTION = 'fosters';

// ─── Read ───────────────────────────────────────────────────────────────

/** Lista os acolhimentos do abrigo, do mais recente para o mais antigo. */
export async function listFosterPlacements(shelterClubId, { maxResults = 1000 } = {}) {
  if (!db) return [];
  if (!shelterClubId) throw new Error('shelterClubId é obrigatório (multi-tenant)');
  const snap = await getDocs(query(
    collection(db, CLUBS_COLLECTION, shelterClubId, FOSTERS_SUBCOLLECTION),
    orderBy('start_date', 'desc'),
    limit(maxResults),
  ));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Acolhimentos da pessoa em todos os abrigos; propostas sem resposta primeiro.
 * O filtro de status e o orderBy existem para usar o índice de grupo
 * `fosters (foster_uid, status, ended_at)`; por isso `ended_at` nasce `null`.
 */
export async function listMyFosterPlacements(uid) {
  if (!db || !uid) return [];
  const snap = await getDocs(query(
    collectionGroup(db, FOSTERS_SUBCOLLECTION),
    where('foster_uid', '==', uid),
    where('status', 'in', [...FOSTER_STATUS]),
    orderBy('ended_at', 'desc'),
    limit(100),
  ));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => FOSTER_STATUS.indexOf(a.status) - FOSTER_STATUS.indexOf(b.status)
      || String(b.start_date).localeCompare(String(a.start_date)));
}

export async function getFosterPlacement(shelterClubId, fosterId) {
  if (!db || !shelterClubId || !fosterId) return null;
  const snap = await getDoc(
    doc(db, CLUBS_COLLECTION, shelterClubId, FOSTERS_SUBCOLLECTION, fosterId),
  );
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

// ─── Avisos ─────────────────────────────────────────────────────────────

const petLabel = (placement) => placement.pet_name || 'um pet';

function notifyFoster(placement, title, message, actor) {
  return createNotification({
    userId: placement.foster_uid, title, message, link: '/perfil#lares-temporarios', actor,
  });
}

async function notifyShelter(placement, title, message, actor) {
  await notifyUsers(
    [placement.proposed_by_uid, ...await listClubStaffIds(placement.shelter_club_id, CLUB_PERMISSION.ANIMALS)],
    { title, message, link: `/organizacoes/${placement.shelter_club_id}/admin?tab=foster`, actor },
  );
}

// ─── Create (proposta de LT) ───────────────────────────────────────────

/**
 * Cria um placement em status 'pending' (ainda não foi aceito pelo LT).
 *
 * O abrigo chama isto quando identifica um LT e propõe receber o pet.
 * O LT (foster_uid) precisa aceitar depois via acceptFosterPlacement().
 */
export async function proposeFosterPlacement(input, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');

  const parsed = createFosterPlacementSchema.parse(input);

  // Valida datas
  const start = new Date(parsed.start_date);
  const end = new Date(parsed.end_date);
  if (end <= start) {
    throw new Error('end_date deve ser maior que start_date');
  }

  // Snapshot do perfil (sem terms_accepted_at — só após aceite)
  const foster_profile_snapshot = {
    full_name: parsed.full_name,
    email: parsed.email,
    phone: parsed.phone,
    cpf: parsed.cpf,
    address: parsed.address,
    environment: parsed.environment,
    has_yard: parsed.has_yard,
    has_fence: parsed.has_fence,
    other_pets: parsed.other_pets,
    experience: parsed.experience,
    years_experience: parsed.years_experience,
  };

  const ref = await addDoc(
    collection(db, CLUBS_COLLECTION, parsed.shelter_club_id, FOSTERS_SUBCOLLECTION),
    {
      shelter_club_id: parsed.shelter_club_id,
      pet_id: parsed.pet_id,
      foster_uid: parsed.foster_uid,
      pet_name: parsed.pet_name || null,
      pet_photo_url: parsed.pet_photo_url || null,
      shelter_name: parsed.shelter_name || null,
      proposed_by_uid: actor.uid,
      foster_profile_snapshot,
      start_date: parsed.start_date,
      end_date: parsed.end_date,
      status: 'pending',
      ended_at: null,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    },
  );

  await createAuditLog({
    action: 'foster_placement_proposed',
    actor,
    details: {
      foster_id: ref.id,
      pet_id: parsed.pet_id,
      foster_uid: parsed.foster_uid,
      shelter_club_id: parsed.shelter_club_id,
    },
  }).catch((err) => {
    logger.warn('fosterService.proposeFosterPlacement', {
      msg: 'audit failed (non-blocking)',
      err: String(err),
    });
  });

  await notifyFoster(
    parsed,
    'Proposta de lar temporário',
    `${parsed.shelter_name || 'Um abrigo'} pergunta se você pode acolher ${petLabel(parsed)}. Veja as datas e responda.`,
    actor,
  );

  return { id: ref.id, status: 'pending' };
}

// ─── Accept (LT aceita o termo) ────────────────────────────────────────

/**
 * LT aceita o placement. Marca status como 'active' e registra o
 * aceite do termo.
 *
 * @param {string} shelterClubId
 * @param {string} fosterId
 * @param {object} acceptance - {terms_version, signature_text}
 * @param {object} actor - {uid} (deve ser o foster_uid)
 */
export async function acceptFosterPlacement(shelterClubId, fosterId, acceptance, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');

  const parsed = acceptFosterPlacementSchema.parse(acceptance);

  const ref = doc(db, CLUBS_COLLECTION, shelterClubId, FOSTERS_SUBCOLLECTION, fosterId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Lar temporário não encontrado.');
  const current = snap.data();

  // Verifica tenant
  if (current.shelter_club_id !== shelterClubId) {
    throw new Error('Cross-tenant access blocked.');
  }
  // Verifica que o actor é o LT
  if (current.foster_uid !== actor.uid) {
    throw new Error('Só o lar temporário (foster_uid) pode aceitar.');
  }
  // Valida transição
  assertValidFosterTransition(current.status, 'active');

  const now = new Date().toISOString();
  const updatedProfile = {
    ...current.foster_profile_snapshot,
    terms_accepted_at: now,
    terms_version: parsed.terms_version,
  };

  await updateDoc(ref, {
    status: 'active',
    foster_profile_snapshot: updatedProfile,
    signature_text: parsed.signature_text,
    document_hash: parsed.document_hash || null,
    updated_at: serverTimestamp(),
  });

  await notifyShelter(
    current,
    'Lar temporário aceito',
    `${current.foster_profile_snapshot?.full_name || 'A pessoa'} aceitou acolher ${petLabel(current)}.`,
    actor,
  );

  await createAuditLog({
    action: 'foster_placement_accepted',
    actor,
    details: { foster_id: fosterId, terms_version: parsed.terms_version },
  }).catch(() => {});

  return { id: fosterId, status: 'active', terms_accepted_at: now };
}

// ─── Extend (prorrogar prazo) ─────────────────────────────────────────

export async function extendFosterPlacement(shelterClubId, fosterId, extension, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');

  const parsed = extendFosterPlacementSchema.parse(extension);

  const ref = doc(db, CLUBS_COLLECTION, shelterClubId, FOSTERS_SUBCOLLECTION, fosterId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Lar temporário não encontrado.');
  const current = snap.data();
  if (current.shelter_club_id !== shelterClubId) {
    throw new Error('Cross-tenant access blocked.');
  }
  assertValidFosterTransition(current.status, 'extended');

  // Valida nova data
  const newEnd = new Date(parsed.new_end_date);
  const currentEnd = new Date(current.end_date);
  if (newEnd <= currentEnd) {
    throw new Error('new_end_date deve ser maior que end_date atual.');
  }

  const update = {
    status: 'extended',
    end_date: parsed.new_end_date,
    extension_reason: parsed.reason,
    updated_at: serverTimestamp(),
  };
  if (!current.original_end_date) {
    update.original_end_date = current.end_date;
  }

  await updateDoc(ref, update);

  await createAuditLog({
    action: 'foster_placement_extended',
    actor,
    details: { foster_id: fosterId, new_end_date: parsed.new_end_date, reason: parsed.reason },
  }).catch(() => {});

  await notifyFoster(
    current,
    'Prazo do lar temporário mudou',
    `O acolhimento de ${petLabel(current)} vai até ${new Date(parsed.new_end_date).toLocaleDateString('pt-BR')}. Motivo: ${parsed.reason}`,
    actor,
  );

  return { id: fosterId, status: 'extended', end_date: parsed.new_end_date };
}

// ─── End (finalizar) ──────────────────────────────────────────────────

export async function endFosterPlacement(shelterClubId, fosterId, endData, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');

  const parsed = endFosterPlacementSchema.parse(endData);

  const ref = doc(db, CLUBS_COLLECTION, shelterClubId, FOSTERS_SUBCOLLECTION, fosterId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Lar temporário não encontrado.');
  const current = snap.data();
  if (current.shelter_club_id !== shelterClubId) {
    throw new Error('Cross-tenant access blocked.');
  }
  assertValidFosterTransition(current.status, 'ended');

  const now = new Date().toISOString();
  await updateDoc(ref, {
    status: 'ended',
    ended_at: now,
    ended_by_uid: actor.uid,
    ended_reason: parsed.reason,
    pet_returned_healthy: parsed.pet_returned_healthy,
    foster_rating: parsed.foster_rating,
    foster_feedback: parsed.foster_feedback,
    updated_at: serverTimestamp(),
  });

  // Cria evento na timeline
  try {
    await addTimelineEvent(
      current.pet_id,
      {
        type: 'note',
        event_date: now,
        data: {
          text: `Lar temporário com ${current.foster_profile_snapshot?.full_name || 'pessoa voluntária'} finalizado: ${parsed.reason}`,
          visibility: 'internal',
        },
      },
      { uid: actor.uid, displayName: actor.displayName },
      { shelterClubId },
    );
  } catch (err) {
    logger.warn('fosterService.endFosterPlacement', {
      msg: 'timeline event failed (non-blocking)',
      err: String(err),
    });
  }

  await createAuditLog({
    action: 'foster_placement_ended',
    actor,
    details: { foster_id: fosterId, reason: parsed.reason, healthy: parsed.pet_returned_healthy },
  }).catch(() => {});

  await notifyFoster(
    current,
    'Lar temporário finalizado',
    `O acolhimento de ${petLabel(current)} terminou. Obrigado por ajudar!`,
    actor,
  );

  return { id: fosterId, status: 'ended' };
}

// ─── Cancel (cancelar antes de começar) ────────────────────────────────

export async function cancelFosterPlacement(shelterClubId, fosterId, reason, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!shelterClubId || !fosterId || !actor?.uid) {
    throw new Error('Parâmetros inválidos');
  }
  const ref = doc(db, CLUBS_COLLECTION, shelterClubId, FOSTERS_SUBCOLLECTION, fosterId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Lar temporário não encontrado.');
  const current = snap.data();
  if (current.shelter_club_id !== shelterClubId) {
    throw new Error('Cross-tenant access blocked.');
  }
  assertValidFosterTransition(current.status, 'cancelled');

  await updateDoc(ref, {
    status: 'cancelled',
    ended_at: new Date().toISOString(),
    ended_by_uid: actor.uid,
    ended_reason: reason || (actor.uid === current.foster_uid ? 'Recusado pela pessoa' : 'Cancelado pelo abrigo'),
    updated_at: serverTimestamp(),
  });

  await createAuditLog({
    action: 'foster_placement_cancelled',
    actor,
    details: { foster_id: fosterId, reason },
  }).catch(() => {});

  if (actor.uid === current.foster_uid) {
    await notifyShelter(
      current,
      'Lar temporário recusado',
      `${current.foster_profile_snapshot?.full_name || 'A pessoa'} não pode acolher ${petLabel(current)} agora.`,
      actor,
    );
  } else {
    await notifyFoster(
      current,
      'Proposta de lar temporário cancelada',
      `O abrigo cancelou a proposta para acolher ${petLabel(current)}.`,
      actor,
    );
  }

  return { id: fosterId, status: 'cancelled' };
}

// ─── Fase 3: Disponibilidade declarada do lar ──────
//
// Aditivo. O abrigo registra as datas em que o lar fica à disposição, a
// capacidade (quantidade de pets) e os tipos de pet aceitos. Não altera o
// status/ciclo de vida do placement — apenas grava campos de disponibilidade.

/**
 * Atualiza a disponibilidade declarada de um placement de lar temporário.
 *
 * @param {string} shelterClubId
 * @param {string} fosterId
 * @param {object} input - {availability_dates?, capacity?, accepted_pet_types?}
 * @param {object} actor - {uid, displayName?}
 */
export async function updateFosterAvailability(shelterClubId, fosterId, input, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!shelterClubId || !fosterId) throw new Error('Parâmetros inválidos');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');

  const parsed = updateFosterAvailabilitySchema.parse(input);

  // Valida cada janela de disponibilidade (fim >= início).
  for (const win of parsed.availability_dates || []) {
    if (win.end_date < win.start_date) {
      throw new Error('Em cada janela, end_date deve ser >= start_date.');
    }
  }

  const ref = doc(db, CLUBS_COLLECTION, shelterClubId, FOSTERS_SUBCOLLECTION, fosterId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Lar temporário não encontrado.');
  const current = snap.data();
  if (current.shelter_club_id !== shelterClubId) {
    throw new Error('Cross-tenant access blocked.');
  }

  // Só grava as chaves realmente enviadas (patch aditivo).
  const update = { updated_at: serverTimestamp() };
  if (parsed.availability_dates !== undefined) update.availability_dates = parsed.availability_dates;
  if (parsed.capacity !== undefined) update.capacity = parsed.capacity;
  if (parsed.accepted_pet_types !== undefined) update.accepted_pet_types = parsed.accepted_pet_types;

  await updateDoc(ref, update);

  await createAuditLog({
    action: 'foster_availability_updated',
    actor,
    details: {
      foster_id: fosterId,
      shelter_club_id: shelterClubId,
      has_dates: parsed.availability_dates !== undefined,
      capacity: parsed.capacity,
      accepted_pet_types: parsed.accepted_pet_types,
    },
  }).catch((err) => {
    logger.warn('fosterService.updateFosterAvailability', {
      msg: 'audit failed (non-blocking)',
      err: String(err),
    });
  });

  return { id: fosterId };
}
