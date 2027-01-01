/**
 * @fileoverview Serviço de Workflow de Adoção (Fase 3).
 *
 * Subcoleção `clubs/{clubId}/adoption_workflow/{applicationId}`. Multi-tenant:
 * cada app pertence a um abrigo. Aprovação cascateia:
 *  1. Marca a app como `approved`
 *  2. Rejeita automaticamente todas as outras apps `applied`/`under_review`
 *     do mesmo pet com nota "Animal já adotado"
 *  3. Marca o pet como `status='adopted'` (se for pet de abrigo)
 *  4. Cria evento `status_change` na timeline do pet
 *
 * @see docs/SHELTER_MGMT_ROADMAP.md § Fase 3
 */

import {
  collection, collectionGroup, doc, getDoc, getDocs, addDoc,
  query, where, orderBy, serverTimestamp, setDoc, updateDoc, writeBatch, limit,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';

/** Quem decide pedidos: responsável, administração ou quem cuida dos animais
 *  do abrigo. Mesma regra do firestore.rules (TASK-300).
 */
async function canDecideApplications(shelterClubId, actorUid) {
  if (!shelterClubId || !actorUid) return false;
  try {
    const memberId = `${shelterClubId}_${actorUid}`;
    const memberSnap = await getDoc(doc(db, 'club_members', memberId));
    const membership = memberSnap.exists() ? memberSnap.data() : null;
    return ['admin', 'owner'].includes(membership?.role)
      || hasClubPermission(null, membership, CLUB_PERMISSION.ANIMALS, actorUid)
      || await hasOpenEntry('club', shelterClubId, actorUid);
  } catch (err) {
    logger.warn('canDecideApplications failed', { shelterClubId, actorUid, err: String(err) });
    return false;
  }
}
import { hasOpenEntry } from '@/core/services/adminEntryService';
import { createAuditLog } from '@/core/services/auditService';
import { createNotification, notifyUsers, NOTIFICATION_TYPE } from '@/core/services/notificationService';
import { CLUB_PERMISSION } from '@/modules/organizations/domain/constants';
import { hasClubPermission } from '@/modules/organizations/domain/permissions';
import { listClubStaffIds } from '@/modules/organizations/services/clubStaffService';
import {
  submitApplicationSchema,
  decideApplicationSchema,
  assertValidTransition,
  completeAdoptionSchema,
  formatInterviewDate,
  isTerminal,
  scheduleInterviewSchema,
} from '@/modules/shelter/domain/operational/adoption';
import {
  buildAdoptionTermsAcceptanceV2,
} from '@/modules/shelter/domain/legal/adoptionTerms';
import { buildFollowUpPlan } from '@/modules/shelter/domain/operational/postAdoption';
import { addTimelineEvent } from '@/modules/shelter/services/timelineService';
import { getAdopterProfile } from '@/modules/shelter/services/adopterProfileService';
// BUG-31 (2026-07-20): _cascadeApproval em decideApplication muta
// diretamente o doc do pet (batch.update(petRef, ...)). Defense em
// profundidade: validate que o actor pode MUTAR o pet antes do batch.
import { createAdopterHistory } from '@/modules/pets/services/petHistoryService';
import { ensureCanMutatePet } from '@/modules/pets/services/petService';

const CLUBS_COLLECTION = 'clubs';
const APPS_SUBCOLLECTION = 'adoption_workflow';
const PETS_COLLECTION = 'pets';

// ─── Submit (pelo adotante) ─────────────────────────────────────────────

/**
 * Adotante submete uma application para adotar um pet.
 *
 * FASE 19 (Bloco 4): o submit também exige o aceite do Termo de
 * Adoção Responsável (Lei 14.063/2020, LGPD). Os campos
 * `terms_accepted_at` + `terms_version` + `signature_text` ficam
 * gravados no doc da application IMUTAVELMENTE. O cliente UI
 * coleta o `signature_text` no formulário de aceite antes de
 * chamar esta função.
 *
 * Backward-compat: applications criadas ANTES deste PR não têm
 * esses campos. A regra do firestore.rules SÓ exige os campos em
 * create (não em update), e a UI que adiciona esse requisito
 * é gated por feature flag. Docs legados continuam funcionando
 * normalmente (a UI exibe "termo pendente" para o abrigo e o
 * adotante pode ser convidado a re-aceitar).
 *
 * @param {object} input - {
 *   pet_id, shelter_club_id, applicant_form,
 *   terms_signature_text?  // Fase 19: nome completo do adotante
 * }
 * @param {object} actor - {uid, displayName}
 * @returns {Promise<{id: string}>}
 */
export async function submitAdoptionApplication(input, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');

  const parsed = submitApplicationSchema.parse(input);

  // Fase 4: se o adotante tem adopter_profile, faz SNAPSHOT dos campos
  // extras no application. Garante que o abrigo vê o perfil completo
  // sem precisar acessar users/{uid}/adopter_profile (regra permissiva
  // demais para abrigo). O snapshot é imutável após o submit.
  const profile = await getAdopterProfile(actor.uid).catch(() => null);
  const applicant_snapshot = profile ? _buildSnapshotFromProfile(profile) : null;

  const payload = {
    pet_id: parsed.pet_id,
    shelter_club_id: parsed.shelter_club_id,
    applicant_uid: actor.uid,
    applicant_form: parsed.applicant_form,
    pet_name: parsed.pet_name || null,
    form_answers: parsed.form_answers || null,
    applicant_snapshot,    // Fase 4: profile completo, se existir
    status: 'applied',
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  };

  // Fase 19 (Bloco 4): se o input trouxer terms_signature_text, grava
  // o aceite do Termo de Adoção Responsável. Opcional para preservar
  // backward-compat com a Fase 3 (que já está em produção sem o termo).
  // A regra do firestore.rules só EXIGE esses campos em create se a
  // feature flag estiver ON — o caller (UI) é quem decide.
  if (parsed.terms_signature_text) {
    try {
      const termsAcceptance = await buildAdoptionTermsAcceptanceV2(parsed.terms_signature_text);
      payload.terms_accepted_at = termsAcceptance.terms_accepted_at;
      payload.terms_version = termsAcceptance.terms_version;
      payload.signature_text = termsAcceptance.signature_text;
      // TASK-128: hash SHA-256 do texto integral — prova de integridade
      // do documento assinado (Lei 14.063/2020).
      payload.document_hash = termsAcceptance.document_hash;
    } catch (err) {
      // Re-raise para que a UI saiba que a assinatura é inválida
      throw new Error(`Termo de Adoção: ${err.message}`);
    }
  }

  const ref = await addDoc(
    collection(db, CLUBS_COLLECTION, parsed.shelter_club_id, APPS_SUBCOLLECTION),
    payload,
  );

  // TASK-128: audit dedicado do aceite do termo (categoria
  // term_acceptance → retenção 5 anos), separado do audit operacional
  // do submit (retenção 6 meses).
  if (payload.terms_accepted_at) {
    await createAuditLog({
      action: 'adoption_terms_accepted',
      actor,
      details: {
        application_id: ref.id,
        pet_id: parsed.pet_id,
        shelter_club_id: parsed.shelter_club_id,
        terms_version: payload.terms_version,
        signature_text: payload.signature_text,
        document_hash: payload.document_hash || null,
        accepted_at: payload.terms_accepted_at,
      },
    }).catch((err) => {
      logger.warn('adoptionService.submitAdoptionApplication', {
        msg: 'terms audit failed (non-blocking)',
        err: String(err),
      });
    });
  }

  await createAuditLog({
    action: 'adoption_application_submitted',
    actor,
    details: {
      application_id: ref.id,
      pet_id: parsed.pet_id,
      shelter_club_id: parsed.shelter_club_id,
      terms_version: payload.terms_version || null,
    },
  }).catch((err) => {
    logger.warn('adoptionService.submitAdoptionApplication', {
      msg: 'audit failed (non-blocking)',
      err: String(err),
    });
  });

  const staffIds = await listClubStaffIds(parsed.shelter_club_id, CLUB_PERMISSION.ANIMALS);
  await notifyUsers(staffIds, {
    title: 'Novo pedido de adoção',
    message: `${parsed.applicant_form.full_name} quer adotar ${parsed.pet_name || 'um pet do abrigo'}.`,
    type: NOTIFICATION_TYPE.ADOPTION_INTEREST,
    link: `/organizacoes/${parsed.shelter_club_id}/admin?tab=applications`,
    actor,
  });

  return { id: ref.id };
}

// ─── List / Get ─────────────────────────────────────────────────────────

/**
 * Lista applications de um abrigo, com filtro opcional de status.
 */
export async function listApplications(shelterClubId, options = {}) {
  if (!db) return [];
  if (!shelterClubId) throw new Error('shelterClubId é obrigatório (multi-tenant)');
  const { status, maxResults = 100, petId } = options;

  const constraints = [];
  if (status) constraints.push(where('status', '==', status));
  if (petId) constraints.push(where('pet_id', '==', petId));
  // Com filtro, a ordenação é feita aqui: com orderBy, cada filtro exigiria um índice próprio.
  const filtered = constraints.length > 0;
  if (!filtered) constraints.push(orderBy('created_at', 'desc'));
  constraints.push(limit(maxResults));

  const q = query(
    collection(db, CLUBS_COLLECTION, shelterClubId, APPS_SUBCOLLECTION),
    ...constraints,
  );
  const snap = await getDocs(q);
  const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (filtered) list.sort((x, y) => (y.created_at?.toMillis?.() ?? 0) - (x.created_at?.toMillis?.() ?? 0));
  return list;
}

/**
 * Lista TODAS as applications do usuário logado, cross-abrigo
 * (TASK-129 — bloco "Minhas adoções" no perfil). CollectionGroup em
 * `adoption_workflow` filtrado por `applicant_uid`; as rules liberam
 * leitura apenas dos docs onde `applicant_uid == request.auth.uid`.
 * Índice composto declarado em firestore.indexes.json
 * (applicant_uid ASC + created_at DESC, scope COLLECTION_GROUP).
 */
export async function listMyApplications(applicantUid, { maxResults = 50 } = {}) {
  if (!db || !applicantUid) return [];
  const q = query(
    collectionGroup(db, APPS_SUBCOLLECTION),
    where('applicant_uid', '==', applicantUid),
    orderBy('created_at', 'desc'),
    limit(maxResults),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Busca application específica. Verifica tenant.
 */
export async function getApplication(shelterClubId, applicationId) {
  if (!db || !shelterClubId || !applicationId) return null;
  const ref = doc(db, CLUBS_COLLECTION, shelterClubId, APPS_SUBCOLLECTION, applicationId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

// ─── Decide (pelo abrigo) ───────────────────────────────────────────────

/**
 * Mudar status de uma application (decisão do abrigo).
 *
 * Se `to_status='approved'`, cascateia:
 *  1. Rejeita outras apps pendentes do mesmo pet
 *  2. Marca pet.status='adopted'
 *  3. Cria evento `status_change` na timeline do pet
 *
 * Se `to_status='rejected'`, exige `decision_notes`.
 */
export async function decideApplication(shelterClubId, applicationId, decision, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!shelterClubId) throw new Error('shelterClubId é obrigatório');
  if (!applicationId) throw new Error('applicationId é obrigatório');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');

  const parsed = decideApplicationSchema.parse(decision);
  if (parsed.to_status === 'adoption_completed') {
    throw new Error('Use completeAdoption: a entrega precisa da assinatura do abrigo.');
  }
  if (parsed.to_status === 'rejected' && !parsed.decision_notes) {
    throw new Error('Recusa exige decision_notes (motivo)');
  }

  const ref = doc(db, CLUBS_COLLECTION, shelterClubId, APPS_SUBCOLLECTION, applicationId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Pedido não encontrado.');
  const current = snap.data();
  if (current.shelter_club_id !== shelterClubId) {
    throw new Error('Este pedido é de outro abrigo.');
  }
  if (current.shelter_club_id !== shelterClubId) {
    // (dupla checagem — defence-in-depth)
    throw new Error('Cross-tenant access blocked.');
  }

  // TASK-300: defense-in-depth multi-tenant — checa se actor é owner/admin do abrigo
  // (Firestore rules compensam, mas aqui é a primeira linha)
  if (!(await canDecideApplications(shelterClubId, actor.uid))) {
    throw new Error('Você não tem permissão para decidir pedidos de adoção deste abrigo.');
  }

  // Valida transição
  if (isTerminal(current.status)) {
    throw new Error('Este pedido já foi encerrado.');
  }
  assertValidTransition(current.status, parsed.to_status);

  // Decisão, recusa dos demais pedidos e status do pet vão no mesmo lote:
  // ou tudo é gravado, ou nada muda.
  const batch = writeBatch(db);
  batch.update(ref, {
    status: parsed.to_status,
    decision_notes: parsed.decision_notes || null,
    decided_by_uid: actor.uid,
    decided_at: new Date().toISOString(),
    updated_at: serverTimestamp(),
  });
  const others = parsed.to_status === 'approved'
    ? await _addApprovalToBatch(batch, shelterClubId, applicationId, current, actor)
    : [];
  await batch.commit();

  if (parsed.to_status === 'approved') await _recordAdoptedOnTimeline(shelterClubId, current.pet_id, actor);
  await _notifyApplicant({ id: applicationId, ...current }, parsed.to_status, parsed.decision_notes, actor);
  for (const other of others) {
    await _notifyApplicant(other, 'rejected', null, actor);
  }

  await createAuditLog({
    action: 'adoption_application_decided',
    actor,
    details: {
      application_id: applicationId,
      pet_id: current.pet_id,
      from: current.status,
      to: parsed.to_status,
      shelter_club_id: shelterClubId,
    },
  }).catch(() => {});

  return { id: applicationId, status: parsed.to_status };
}

// ─── Cancel (pelo applicant ou abrigo) ──────────────────────────────────

/**
 * Cancela uma application (pode ser o applicant ou o abrigo).
 */
export async function cancelApplication(shelterClubId, applicationId, reason, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!shelterClubId || !applicationId) throw new Error('shelterClubId e applicationId são obrigatórios');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');

  const ref = doc(db, CLUBS_COLLECTION, shelterClubId, APPS_SUBCOLLECTION, applicationId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Pedido não encontrado.');
  const current = snap.data();

  const isApplicant = current.applicant_uid === actor.uid;
  if (!isApplicant && !(await canDecideApplications(shelterClubId, actor.uid))) {
    throw new Error('Só quem fez o pedido ou a equipe do abrigo pode cancelar.');
  }
  if (isTerminal(current.status)) {
    throw new Error('Este pedido já foi encerrado.');
  }

  const toStatus = isApplicant ? 'withdrawn' : 'cancelled';
  assertValidTransition(current.status, toStatus);

  const batch = writeBatch(db);
  batch.update(ref, {
    status: toStatus,
    decision_notes: reason || null,
    decided_by_uid: actor.uid,
    decided_at: new Date().toISOString(),
    updated_at: serverTimestamp(),
  });
  // Aprovação desfeita pelo abrigo: o pet volta a aparecer para adoção.
  if (!isApplicant && current.status === 'approved') {
    batch.update(doc(db, PETS_COLLECTION, current.pet_id), {
      status: 'available',
      adopted_at: null,
      adopted_by: null,
      updated_at: serverTimestamp(),
    });
  }
  await batch.commit();

  await createAuditLog({
    action: 'adoption_application_cancelled',
    actor,
    details: { application_id: applicationId, to: toStatus, reason: reason || null },
  }).catch(() => {});

  if (isApplicant) {
    await notifyUsers(await listClubStaffIds(shelterClubId, CLUB_PERMISSION.ANIMALS), {
      title: 'Pedido de adoção retirado',
      message: `${current.applicant_form?.full_name || 'A pessoa'} desistiu de adotar ${current.pet_name || 'o pet'}.${
        current.status === 'approved' ? ' O pet continua como adotado: edite a situação dele para anunciar de novo.' : ''}`,
      type: NOTIFICATION_TYPE.ADOPTION_REJECTED,
      link: `/organizacoes/${shelterClubId}/admin?tab=applications`,
      actor,
    });
  } else {
    await _notifyApplicant({ id: applicationId, ...current }, toStatus, reason, actor);
  }

  return { id: applicationId, status: toStatus };
}

// ─── Conversa, entrega e anotações ─────────────────────────────────────

/** Lê o pedido e confere se quem age é da equipe que decide. */
async function _requireStaffApplication(shelterClubId, applicationId, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');
  const application = await getApplication(shelterClubId, applicationId);
  if (!application) throw new Error('Pedido não encontrado.');
  if (!(await canDecideApplications(shelterClubId, actor.uid))) {
    throw new Error('Você não tem permissão para cuidar dos pedidos deste abrigo.');
  }
  return application;
}

/** O abrigo marca (ou remarca) a conversa com quem pediu. */
export async function scheduleInterview(shelterClubId, applicationId, input, actor) {
  const parsed = scheduleInterviewSchema.parse(input);
  const application = await _requireStaffApplication(shelterClubId, applicationId, actor);
  if (isTerminal(application.status)) throw new Error('Este pedido já foi encerrado.');

  await updateDoc(doc(db, CLUBS_COLLECTION, shelterClubId, APPS_SUBCOLLECTION, applicationId), {
    interview_at: parsed.at,
    interview_mode: parsed.mode,
    interview_place: parsed.place || null,
    interview_status: 'scheduled',
    interview_reply: null,
    // Marcar a conversa já mostra que a análise começou.
    ...(application.status === 'applied' ? { status: 'under_review' } : {}),
    updated_at: serverTimestamp(),
  });
  await createNotification({
    userId: application.applicant_uid,
    title: 'Conversa marcada com o abrigo',
    message: `Sobre a adoção de ${application.pet_name || 'um pet'}: ${formatInterviewDate(parsed.at)}. Confirme se você pode.`,
    type: NOTIFICATION_TYPE.ADOPTION_MATCH,
    link: `/adocoes/${shelterClubId}/${applicationId}`,
    actor,
  });
}

/** Quem pediu confirma a conversa ou pede outro horário. */
export async function replyInterview(shelterClubId, applicationId, { confirmed, message }, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');
  const application = await getApplication(shelterClubId, applicationId);
  if (application?.applicant_uid !== actor.uid) throw new Error('Só quem fez o pedido pode responder.');
  const reply = String(message || '').trim().slice(0, 500);
  if (!confirmed && !reply) throw new Error('Diga quando você pode conversar.');

  await updateDoc(doc(db, CLUBS_COLLECTION, shelterClubId, APPS_SUBCOLLECTION, applicationId), {
    interview_status: confirmed ? 'confirmed' : 'reschedule',
    interview_reply: reply || null,
    updated_at: serverTimestamp(),
  });
  const name = application.applicant_form?.full_name || 'A pessoa';
  await notifyUsers(await listClubStaffIds(shelterClubId, CLUB_PERMISSION.ANIMALS), {
    title: confirmed ? 'Conversa confirmada' : 'Pedido de outro horário',
    message: confirmed
      ? `${name} confirmou a conversa de ${formatInterviewDate(application.interview_at)}.`
      : `${name} não pode nesse horário: ${reply}`,
    type: NOTIFICATION_TYPE.ADOPTION_INTEREST,
    link: `/organizacoes/${shelterClubId}/admin?tab=applications`,
    actor,
  });
}

/**
 * Entrega do pet: o abrigo assina o termo que a pessoa já aceitou, o pedido é
 * concluído e o acompanhamento começa. Tudo no mesmo lote.
 */
export async function completeAdoption(shelterClubId, applicationId, input, actor) {
  const parsed = completeAdoptionSchema.parse(input);
  const application = await _requireStaffApplication(shelterClubId, applicationId, actor);
  assertValidTransition(application.status, 'adoption_completed');
  const deliveredAt = new Date(`${parsed.delivered_on}T12:00:00`).toISOString();

  const batch = writeBatch(db);
  batch.update(doc(db, CLUBS_COLLECTION, shelterClubId, APPS_SUBCOLLECTION, applicationId), {
    status: 'adoption_completed',
    delivered_at: deliveredAt,
    shelter_signature_text: parsed.signature_text,
    shelter_signed_at: new Date().toISOString(),
    shelter_signed_by_uid: actor.uid,
    updated_at: serverTimestamp(),
  });
  batch.set(doc(db, CLUBS_COLLECTION, shelterClubId, 'post_adoption', applicationId), {
    application_id: applicationId,
    shelter_club_id: shelterClubId,
    pet_id: application.pet_id,
    pet_name: application.pet_name || null,
    adopter_uid: application.applicant_uid,
    adopter_name: application.applicant_form?.full_name || null,
    adoption_date: deliveredAt,
    milestones: buildFollowUpPlan(deliveredAt),
    check_ins: {},
    status: 'active',
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  await batch.commit();
  // O histórico do pet guarda quem adotou; se falhar, a entrega já valeu.
  await createAdopterHistory(application.pet_id, {
    adopter_uid: application.applicant_uid,
    adopter_name: application.applicant_form?.full_name || 'Adotante',
    status: 'active',
    start_date: parsed.delivered_on,
    adoption_id: applicationId,
  }, actor).catch((err) => logger.warn('adoptionService.completeAdoption', { msg: 'histórico do pet', err: String(err) }));

  await _notifyApplicant({ ...application, id: applicationId }, 'adoption_completed', null, actor);
  await createAuditLog({
    action: 'adoption_completed',
    actor,
    details: { application_id: applicationId, pet_id: application.pet_id, shelter_club_id: shelterClubId },
  }).catch(() => {});
}

/** Anotações internas da equipe, por pedido. Quem pediu a adoção não tem acesso. */
export async function listAdoptionNotes(shelterClubId) {
  if (!db || !shelterClubId) return {};
  const snap = await getDocs(query(collection(db, CLUBS_COLLECTION, shelterClubId, 'adoption_notes'), limit(300)));
  return Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
}

export async function saveAdoptionNote(shelterClubId, applicationId, text, actor) {
  if (!db) throw new Error('Serviço indisponível. Tente de novo em instantes.');
  if (!actor?.uid) throw new Error('Entre na sua conta para continuar.');
  await setDoc(doc(db, CLUBS_COLLECTION, shelterClubId, 'adoption_notes', applicationId), {
    text: String(text || '').trim().slice(0, 4000),
    updated_by_uid: actor.uid,
    updated_by_name: actor.displayName || null,
    updated_at: serverTimestamp(),
  });
}

// ─── Apoio à decisão ───────────────────────────────────────────────────

/**
 * Acrescenta ao lote da aprovação a recusa dos demais pedidos do mesmo pet e
 * o status `adopted` do pet. Devolve os pedidos recusados, para avisar.
 */
async function _addApprovalToBatch(batch, shelterClubId, approvedAppId, approved, actor) {
  const petId = approved.pet_id;
  if (!petId) return [];
  // BUG-31 (2026-07-20): confere a permissão antes de escrever no pet.
  await ensureCanMutatePet(petId, actor);

  const pendentes = await getDocs(query(
    collection(db, CLUBS_COLLECTION, shelterClubId, APPS_SUBCOLLECTION),
    where('pet_id', '==', petId),
    where('status', 'in', ['applied', 'under_review']),
  ));
  const others = pendentes.docs.filter((d) => d.id !== approvedAppId);
  for (const d of others) {
    batch.update(d.ref, {
      status: 'rejected',
      // A nota da aprovação é da pessoa aprovada e não vai para os demais.
      decision_notes: 'Este pet foi adotado por outra pessoa.',
      decided_by_uid: actor.uid,
      decided_at: new Date().toISOString(),
      updated_at: serverTimestamp(),
    });
  }

  const petRef = doc(db, PETS_COLLECTION, petId);
  const petSnap = await getDoc(petRef);
  const pet = petSnap.exists() ? petSnap.data() : null;
  if (pet?.owner_type === 'organization' && pet.owner_id === shelterClubId) {
    batch.update(petRef, {
      status: 'adopted',
      status_changed_at: new Date().toISOString(),
      adopted_at: serverTimestamp(),
      adopted_by: approved.applicant_uid || null,
      updated_at: serverTimestamp(),
    });
  }
  return others.map((d) => ({ id: d.id, ...d.data() }));
}

async function _recordAdoptedOnTimeline(shelterClubId, petId, actor) {
  try {
    await addTimelineEvent(
      petId,
      {
        type: 'status_change',
        event_date: new Date().toISOString(),
        data: {
          from_status: 'available',
          to_status: 'adopted',
          reason: 'Pedido de adoção aprovado',
        },
        recorded_by_name: actor.displayName,
      },
      { uid: actor.uid, displayName: actor.displayName },
      { shelterClubId },
    );
  } catch (err) {
    logger.warn('adoptionService._recordAdoptedOnTimeline', {
      msg: 'timeline event creation failed (non-blocking)',
      err: String(err),
    });
  }
}

const APPLICANT_NOTICE = {
  under_review: ['Seu pedido está em análise', (pet) => `O abrigo começou a analisar seu pedido para adotar ${pet}.`],
  approved: ['Pedido de adoção aprovado', (pet) => `O abrigo aprovou seu pedido para adotar ${pet}. Combine a entrega com a equipe.`],
  rejected: ['Pedido de adoção não aprovado', (pet) => `Desta vez seu pedido para adotar ${pet} não foi aprovado.`],
  adoption_completed: ['Adoção concluída', (pet) => `A adoção de ${pet} foi concluída. O termo assinado e as datas do acompanhamento estão no seu pedido.`],
  cancelled: ['Pedido de adoção cancelado', (pet) => `O abrigo cancelou seu pedido para adotar ${pet}.`],
};

/** Avisa quem fez o pedido sobre a mudança de status. Não interrompe a decisão. */
async function _notifyApplicant(application, status, notes, actor) {
  const notice = APPLICANT_NOTICE[status];
  if (!notice) return;
  const [title, message] = notice;
  const text = message(application.pet_name || 'o pet');
  await createNotification({
    userId: application.applicant_uid,
    title,
    message: notes ? `${text} Mensagem do abrigo: ${notes}` : text,
    type: ['rejected', 'cancelled'].includes(status)
      ? NOTIFICATION_TYPE.ADOPTION_REJECTED
      : NOTIFICATION_TYPE.ADOPTION_MATCH,
    link: `/adocoes/${application.shelter_club_id}/${application.id}`,
    actor,
  });
}

// Helper: extrai um snapshot leve do profile completo (Fase 4)
function _buildSnapshotFromProfile(profile) {
  if (!profile) return null;
  return {
    full_name: profile.full_name,
    phone: profile.phone,
    email: profile.email,
    address: profile.address,
    household_size: profile.household_size,
    household_adults: profile.household_adults,
    household_children: profile.household_children,
    children_ages: profile.children_ages,
    home_type: profile.home_type,
    has_yard: profile.has_yard,
    yard_size_m2: profile.yard_size_m2,
    has_fence: profile.has_fence,
    living_arrangement: profile.living_arrangement,
    landlord_allows_pets: profile.landlord_allows_pets,
    household_all_agree: profile.household_all_agree,
    pet_experience_level: profile.pet_experience_level,
    years_of_experience: profile.years_of_experience,
    current_pets: profile.current_pets,
    had_pets_before: profile.had_pets_before,
    previous_pets_deceased_or_given: profile.previous_pets_deceased_or_given,
    monthly_income_range: profile.monthly_income_range,
    willing_to_spend_vet: profile.willing_to_spend_vet,
    has_vet_reference: profile.has_vet_reference,
    vet_name: profile.vet_name,
    vet_phone: profile.vet_phone,
    adoption_reason: profile.adoption_reason,
    hours_alone_per_day: profile.hours_alone_per_day,
    exercise_time_per_day_minutes: profile.exercise_time_per_day_minutes,
    has_transport: profile.has_transport,
    profile_completeness: profile.profile_completeness,
    snapshot_at: new Date().toISOString(),
  };
}
