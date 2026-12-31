/**
 * @fileoverview Cloud Function triggers: módulo de voluntários (Fase 13).
 *
 * Quatro triggers reativos + helpers de idempotência/DLQ. Padrão de design: o handler de
 * lógica (testável sem `firebase-functions`) fica aqui; a amarração
 * com os triggers (v2) é feita em `functions/index.js` (mesmo padrão
 * das demais).
 *
 * Triggers:
 *   1. notifyAdminOnNewVolunteer
 *      → onCreate clubs/{clubId}/volunteers/{volunteerUid}
 *      → Notifica todos os admins/owners do abrigo.
 *
 *   2. notifyVolunteerOnStatusChange
 *      → onUpdate clubs/{clubId}/volunteers/{volunteerUid}
 *      → Só quando o abrigo muda o `status`. Se foi a própria pessoa
 *        (`status_changed_by`), o app já avisa a equipe.
 *
 *   3. notifyAdminOnNewParticipation
 *      → onCreate clubs/{clubId}/volunteer_participations/{participationId}
 *      → Notifica admins do abrigo.
 *
 *   4. notifyOnCheckInOut
 *      → onUpdate clubs/{clubId}/volunteer_participations/{participationId}
 *      → Dispara APENAS quando `check_in` ou `check_out` mudam.
 *
 * Idempotência:
 *   Cada notificação gera um `dedup_id` determinístico:
 *     sha256(prefix + '|' + parts).slice(0, 16)
 *   O id é gravado em `notification_dedup/{dedupId}` dentro de uma
 *   transação. Se o doc já existe, o envio é suprimido. Previne
 *   double-send em caso de retry do trigger.
 *
 * DLQ:
 *   Qualquer falha de processamento vai para
 *   `dlq_volunteer_notifications/{autoId}` com payload + erro. Não
 *   usa `await sendToDLQ` para capturar o erro do trigger — só para
 *   enriquecer o log. O Firebase já faz retry automático do trigger.
 *
 * @see docs/SHELTER_MGMT_ROADMAP.md § Fase 13
 */

const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const crypto = require('crypto');
const { dueDay } = require('./dailyReminders');

if (!global.__viralataInitialized) {
  initializeApp();
  global.__viralataInitialized = true;
}
const db = getFirestore('viralata');

let _logger = {
  info: () => {},
  warn: () => {},
  error: () => {},
};

function setLogger(logger) {
  if (logger && typeof logger.info === 'function') {
    _logger = logger;
  }
}

const DEDUP_COLLECTION = 'notification_dedup';
const DLQ_COLLECTION = 'dlq_volunteer_notifications';
const NOTIFICATIONS_COLLECTION = 'notifications';

// ════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════

/**
 * Gera id determinístico pra idempotência. Mesmo input → mesmo id.
 * Inclui um timestamp com granularidade de dia (YYYY-MM-DD) pra
 * permitir reenvio se o admin quiser (e o `parts` incluir a data).
 */
function dedupId(prefix, ...parts) {
  return (
    prefix +
    ':' +
    crypto
      .createHash('sha256')
      .update(parts.filter(Boolean).join('|'))
      .digest('hex')
      .slice(0, 16)
  );
}

/**
 * Grava evento no DLQ. Best-effort: erro do DLQ é logado mas não
 * propaga (não queremos mascarar a falha original).
 */
async function sendToDLQ(triggerName, payload, error) {
  try {
    await db.collection(DLQ_COLLECTION).add({
      trigger: triggerName,
      payload,
      error: {
        message: error?.message || String(error),
        stack: error?.stack || null,
      },
      failed_at: new Date().toISOString(),
      retry_count: 0,
    });
    _logger.error(`volunteerTriggers: ${triggerName} sent to DLQ`, {
      error: error?.message,
    });
  } catch (dlqErr) {
    _logger.error(`volunteerTriggers: ${triggerName} DLQ write failed`, {
      original: String(error),
      dlq: String(dlqErr),
    });
  }
}

/**
 * Cria uma notificação por recipient, com dedup transacional.
 * Retorna true se a notificação foi criada, false se foi suprimida
 * por duplicata.
 *
 * @param {string} dedupKey - chave determinística (sem prefixo)
 * @param {object} payload - {type, club_id, title, body, link?, actor_id?}
 * @param {string[]} recipientUids - uids dos destinatários
 */
async function createNotificationForRecipients(dedupKey, payload, recipientUids) {
  if (!Array.isArray(recipientUids) || recipientUids.length === 0) {
    return { created: 0, suppressed: 0 };
  }

  const dedupRef = db.collection(DEDUP_COLLECTION).doc(dedupKey);

  // Checagem rápida (best-effort) fora da transação
  const dedupDoc = await dedupRef.get();
  if (dedupDoc.exists) {
    _logger.info('volunteerTriggers: dedup hit, skipping', { dedupKey });
    return { created: 0, suppressed: recipientUids.length };
  }

  // Cria dedup + fan-out numa transação
  const createdAt = new Date().toISOString();
  const createdAtMs = Date.now();

  await db.runTransaction(async (t) => {
    const fresh = await t.get(dedupRef);
    if (fresh.exists) {
      // Outra invocação paralela chegou primeiro
      return;
    }
    t.set(dedupRef, {
      sent_at: createdAt,
      sent_at_ms: createdAtMs,
      payload_type: payload.type,
    });
    recipientUids.forEach((uid) => {
      const ref = db.collection(NOTIFICATIONS_COLLECTION).doc();
      t.set(ref, {
        user_id: uid,
        type: payload.type,
        club_id: payload.club_id || null,
        title: String(payload.title || '').slice(0, 140),
        message: String(payload.body || '').slice(0, 300),
        link: payload.link || null,
        actor_id: payload.actor_id || null,
        actor_name: payload.actor_name || null,
        read: false,
        read_at: null,
        created_at: createdAt,
        created_at_ms: createdAtMs,
        dedup_key: dedupKey,
      });
    });
  });

  return { created: recipientUids.length, suppressed: 0 };
}

/**
 * Busca os uids de admin do abrigo em `club_members` (id `{clubId}_{uid}`).
 */
async function getShelterAdminUids(clubId) {
  const snap = await db
    .collection('club_members')
    .where('club_id', '==', clubId)
    .where('role', 'in', ['admin', 'owner'])
    .get();
  return snap.docs.map((d) => d.data().user_id).filter(Boolean);
}

// ════════════════════════════════════════════════════════════════════
// TRIGGER 1: onCreate clubs/{clubId}/volunteers/{volunteerUid}
// ════════════════════════════════════════════════════════════════════

async function runNotifyAdminOnNewVolunteer(event) {
  const data = event.data?.data();
  if (!data) return;
  const { clubId, volunteerUid } = event.params;

  const adminUids = await getShelterAdminUids(clubId);
  if (adminUids.length === 0) {
    _logger.warn('volunteerTriggers: no admins found for new volunteer', {
      club_id: clubId,
    });
    return;
  }

  const key = dedupId(
    'new-volunteer',
    clubId,
    volunteerUid,
    data.created_at?.toMillis?.()?.toString() || data.joined_at || '',
  );

  await createNotificationForRecipients(
    key,
    {
      type: 'volunteer_new_roster',
      club_id: clubId,
      title: 'Novo voluntário no abrigo',
      body: `${data.volunteer_name || 'Um voluntário'} entrou na equipe de voluntários.`,
      link: `/organizacoes/${clubId}/admin?tab=roster`,
      actor_id: volunteerUid,
      actor_name: data.volunteer_name || null,
    },
    adminUids,
  );

  _logger.info('volunteerTriggers: new volunteer notified admins', {
    club_id: clubId,
    volunteer_uid: volunteerUid,
    admins_count: adminUids.length,
  });
}

// ════════════════════════════════════════════════════════════════════
// TRIGGER 2: onUpdate clubs/{clubId}/volunteers/{volunteerUid}
// (status change only)
// ════════════════════════════════════════════════════════════════════

const STATUS_TEXT = {
  active: 'reativou sua participação como voluntário.',
  paused: 'pausou sua participação como voluntário.',
  blocked: 'suspendeu sua participação como voluntário.',
  left: 'encerrou sua participação como voluntário.',
};

/** Texto do aviso, ou null quando não há o que avisar à pessoa. */
function statusChangeText(before, after, volunteerUid, clubName) {
  if (!before || !after || before.status === after.status) return null;
  // Quem mudou foi a própria pessoa, ou os dados dela foram apagados (LGPD).
  if (after.status_changed_by === volunteerUid || after.deleted_at) return null;
  const text = STATUS_TEXT[after.status];
  return text ? `${clubName || 'O abrigo'} ${text}` : null;
}

async function runNotifyVolunteerOnStatusChange(event) {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!after) return;

  const { clubId, volunteerUid } = event.params;
  if (!statusChangeText(before, after, volunteerUid)) return;
  const club = await db.collection('clubs').doc(clubId).get();

  const key = dedupId(
    'volunteer-status',
    clubId,
    volunteerUid,
    after.status,
    after.updated_at?.toMillis?.()?.toString() || '',
  );

  await createNotificationForRecipients(
    key,
    {
      type: 'volunteer_status_change',
      club_id: clubId,
      title: 'Seu voluntariado foi atualizado',
      body: statusChangeText(before, after, volunteerUid, club.exists && club.data().name),
      link: '/perfil/voluntario',
      actor_id: null,
    },
    [volunteerUid],
  );

  _logger.info('volunteerTriggers: status change notified', {
    club_id: clubId,
    volunteer_uid: volunteerUid,
    from: before.status,
    to: after.status,
  });
}

// ════════════════════════════════════════════════════════════════════
// TRIGGER 3: onCreate clubs/{clubId}/volunteer_participations/{pid}
// ════════════════════════════════════════════════════════════════════

async function runNotifyAdminOnNewParticipation(event) {
  const data = event.data?.data();
  if (!data) return;
  const { clubId, participationId } = event.params;

  const adminUids = await getShelterAdminUids(clubId);
  if (adminUids.length === 0) return;

  const key = dedupId(
    'new-participation',
    clubId,
    participationId,
    data.created_at?.toMillis?.()?.toString() || '',
  );

  const day = dueDay(data.event_date);
  const when = day ? ` em ${day.slice(8, 10)}/${day.slice(5, 7)}` : '';

  await createNotificationForRecipients(
    key,
    {
      type: 'volunteer_new_participation',
      club_id: clubId,
      title: 'Nova participação registrada',
      body: `${data.volunteer_name || 'Voluntário'}: ${data.event_label || 'atividade'}${when}.`,
      link: `/organizacoes/${clubId}/admin?tab=roster`,
      actor_id: data.created_by || data.volunteer_uid || null,
      actor_name: data.volunteer_name || null,
    },
    adminUids,
  );

  _logger.info('volunteerTriggers: new participation notified admins', {
    club_id: clubId,
    participation_id: participationId,
    admins_count: adminUids.length,
  });
}

// ════════════════════════════════════════════════════════════════════
// TRIGGER 4: onUpdate check_in / check_out
// ════════════════════════════════════════════════════════════════════

async function runNotifyOnCheckInOut(event) {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!after) return;

  const { clubId, participationId } = event.params;

  const checkInChanged = before?.check_in !== after.check_in;
  const checkOutChanged = before?.check_out !== after.check_out;
  if (!checkInChanged && !checkOutChanged) return;

  // Notifica admins (sempre) e o voluntário (apenas no check-out, como
  // confirmação; check-in notifica o próprio voluntário como recibo).
  const adminUids = await getShelterAdminUids(clubId);
  const checkEvent = checkInChanged ? 'check_in' : 'check_out';
  const volunteerUid = after.volunteer_uid;

  const recipients = new Set(adminUids);
  if (volunteerUid) recipients.add(volunteerUid);

  const key = dedupId(
    'check',
    clubId,
    participationId,
    checkEvent,
    after[checkEvent]?.toMillis?.()?.toString() || after[checkEvent] || '',
  );

  await createNotificationForRecipients(
    key,
    {
      type: checkEvent === 'check_in' ? 'volunteer_check_in' : 'volunteer_check_out',
      club_id: clubId,
      title: checkEvent === 'check_in' ? 'Check-in realizado' : 'Check-out realizado',
      body:
        checkEvent === 'check_in'
          ? `${after.volunteer_name || 'Voluntário'} bateu ponto.`
          : `${after.volunteer_name || 'Voluntário'} encerrou o turno${
              after.hours_logged != null
                ? ` — ${after.hours_logged}h registradas`
                : ''
            }.`,
      // Admins e voluntário recebem o mesmo aviso: página que os dois abrem.
      link: `/organizacoes/${clubId}`,
      actor_id: volunteerUid || null,
      actor_name: after.volunteer_name || null,
    },
    [...recipients],
  );

  _logger.info('volunteerTriggers: check in/out notified', {
    club_id: clubId,
    participation_id: participationId,
    check_event: checkEvent,
    recipients: recipients.size,
  });
}

// ════════════════════════════════════════════════════════════════════
// PUBLIC: wrappers com try/catch + DLQ. Chamados pelos triggers
// definidos em `functions/index.js`. Cada um retorna `{ok:true}`
// (sucesso ou duplicata suprimida) ou `{ok:false, error}`.
// ════════════════════════════════════════════════════════════════════

async function safeRun(triggerName, payload, fn) {
  try {
    const result = await fn();
    return { ok: true, result };
  } catch (err) {
    _logger.error(`volunteerTriggers: ${triggerName} failed`, {
      error: err?.message,
      stack: err?.stack,
    });
    await sendToDLQ(triggerName, payload, err);
    return { ok: false, error: err?.message };
  }
}

async function runNotifyAdminOnNewVolunteerSafe(event) {
  const { clubId, volunteerUid } = event.params || {};
  return safeRun(
    'notifyAdminOnNewVolunteer',
    { clubId, volunteerUid },
    () => runNotifyAdminOnNewVolunteer(event),
  );
}

async function runNotifyVolunteerOnStatusChangeSafe(event) {
  const { clubId, volunteerUid } = event.params || {};
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  return safeRun(
    'notifyVolunteerOnStatusChange',
    {
      clubId,
      volunteerUid,
      from: before?.status,
      to: after?.status,
    },
    () => runNotifyVolunteerOnStatusChange(event),
  );
}

async function runNotifyAdminOnNewParticipationSafe(event) {
  const { clubId, participationId } = event.params || {};
  return safeRun(
    'notifyAdminOnNewParticipation',
    { clubId, participationId },
    () => runNotifyAdminOnNewParticipation(event),
  );
}

async function runNotifyOnCheckInOutSafe(event) {
  const { clubId, participationId } = event.params || {};
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  const eventName =
    before?.check_in !== after?.check_in
      ? 'check_in'
      : before?.check_out !== after?.check_out
        ? 'check_out'
        : 'unknown';
  return safeRun(
    'notifyOnCheckInOut',
    { clubId, participationId, event_type: eventName },
    () => runNotifyOnCheckInOut(event),
  );
}

module.exports = {
  // Core (testável)
  dedupId,
  statusChangeText,
  runNotifyAdminOnNewVolunteer,
  runNotifyVolunteerOnStatusChange,
  runNotifyAdminOnNewParticipation,
  runNotifyOnCheckInOut,
  getShelterAdminUids,
  createNotificationForRecipients,
  sendToDLQ,
  setLogger,
  // Wrappers com DLQ (chamados pelos triggers em index.js)
  runNotifyAdminOnNewVolunteerSafe,
  runNotifyVolunteerOnStatusChangeSafe,
  runNotifyAdminOnNewParticipationSafe,
  runNotifyOnCheckInOutSafe,
  // Constants
  DEDUP_COLLECTION,
  DLQ_COLLECTION,
  NOTIFICATIONS_COLLECTION,
};
