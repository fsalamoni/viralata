/**
 * @fileoverview Serviço de Timeline do Animal (Fase 2).
 *
 * CRUD + queries sobre a subcoleção `pets/{petId}/timeline/{eventId}`.
 * Esta é a primeira subcoleção com multi-tenant enforcement: cada evento
 * carrega `shelter_club_id` e o Firestore rule garante que só o abrigo
 * correto lê/escreve.
 *
 * @see docs/SHELTER_MGMT_ROADMAP.md § Fase 2 + § 11.1
 */

import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, serverTimestamp, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { createAuditLog } from '@/core/services/auditService';
import {
  timelineEventCreateSchema,
  timelineEventUpdateSchema,
  validateTimelinePayload,
  TIMELINE_EVENT_TYPES,
} from '@/modules/shelter/domain/core/timeline';

const PETS_COLLECTION = 'pets';
const TIMELINE_SUBCOLLECTION = 'timeline';

// ─── Read ───────────────────────────────────────────────────────────────

/**
 * Lista os eventos da timeline de um pet, em ordem decrescente por data.
 *
 * @param {string} petId
 * @param {string} shelterClubId - filtra por abrigo (multi-tenant)
 * @param {object} options
 * @param {number} options.maxResults - default 100
 * @returns {Promise<Array<{id, pet_id, shelter_club_id, type, event_date, recorded_by_uid, recorded_by_name, data, created_at}>>}
 */
export async function listTimelineEvents(petId, shelterClubId, options = {}) {
  if (!db) return [];
  if (!petId) throw new Error('petId é obrigatório');
  if (!shelterClubId) throw new Error('shelterClubId é obrigatório (multi-tenant)');
  const { maxResults = 100 } = options;

  const q = query(
    collection(db, PETS_COLLECTION, petId, TIMELINE_SUBCOLLECTION),
    where('shelter_club_id', '==', shelterClubId),
    orderBy('event_date', 'desc'),
    limit(maxResults),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// ─── Write ──────────────────────────────────────────────────────────────

/**
 * Adiciona um evento na timeline.
 *
 * @param {string} petId
 * @param {object} input - {type, event_date?, data, recorded_by_name?}
 * @param {object} actor - {uid, displayName?}
 * @returns {Promise<{id: string}>}
 *
 * Valida o payload específico do tipo (discriminated union). O
 * `shelter_club_id` é derivado do `actor.uid` (busca abrigo do usuário)
 * OU passado explicitamente. Para evitar lookup, exigimos que o caller
 * passe via options.
 */
export async function addTimelineEvent(petId, input, actor, options = {}) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!petId) throw new Error('petId é obrigatório');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');
  if (!options.shelterClubId) {
    throw new Error('shelterClubId é obrigatório nas options (multi-tenant)');
  }

  // 1. Validação geral (campos top-level)
  const top = timelineEventCreateSchema.parse(input);

  // 2. Validação específica do payload (discriminated por type)
  const data = validateTimelinePayload(top.type, top.data);

  // 3. Monta o doc final
  const event_date = top.event_date || new Date().toISOString();
  const payload = {
    pet_id: petId,
    shelter_club_id: options.shelterClubId,
    type: top.type,
    event_date,
    recorded_by_uid: actor.uid,
    recorded_by_name: top.recorded_by_name || actor.displayName || null,
    data,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  };

  const ref = await addDoc(
    collection(db, PETS_COLLECTION, petId, TIMELINE_SUBCOLLECTION),
    payload,
  );

  // 4. Audit log
  await createAuditLog({
    action: 'timeline_event_added',
    actor,
    details: {
      pet_id: petId,
      event_id: ref.id,
      type: top.type,
      shelter_club_id: options.shelterClubId,
    },
  }).catch((err) => {
    logger.warn('timelineService.addTimelineEvent', {
      msg: 'audit failed (non-blocking)',
      err: String(err),
    });
  });

  return { id: ref.id };
}

// ─── Bulk: Backfill (Fase 2 inicial) ───────────────────────────────────

// ─── Read helper (sem tenant filter, só para o próprio abrigo) ──────────
