/**
 * Lembretes do acompanhamento depois da adoção: avisa a família quando chega a
 * data de contar como o pet está. Cada etapa avisa uma vez só (`reminded_steps`).
 *
 * Roda dentro de `sendShiftReminders` (de hora em hora), sem agendamento
 * próprio: cada agendamento a mais no Google Cloud tem custo mensal.
 */
'use strict';

const { FieldValue } = require('firebase-admin/firestore');
const { notice, publishedTexts } = require('./noticeTexts');

/** 12h UTC = 9h em Brasília. */
const REMINDER_HOUR_UTC = 12;

/** Etapas vencidas, sem resposta e ainda não avisadas. */
function stepsToRemind(post, now) {
  if (post?.status !== 'active' || post.return_requested_at) return [];
  const reminded = post.reminded_steps || [];
  return (post.milestones || []).filter((m) => new Date(m.scheduled_for) <= now
    && !post.check_ins?.[m.source_milestone_index]
    && !reminded.includes(m.source_milestone_index));
}

async function runPostAdoptionReminders({ db, logger, now = new Date() }) {
  if (now.getUTCHours() !== REMINDER_HOUR_UTC) return { sent: 0 };
  // Sem `where`: filtro em grupo de coleção exigiria índice novo.
  // ponytail: lê todos os acompanhamentos uma vez por dia; filtrar no banco quando passar de alguns milhares.
  const snap = await db.collectionGroup('post_adoption').get();
  const texts = snap.docs.length ? await publishedTexts(db) : {};
  let sent = 0;

  for (const doc of snap.docs) {
    const post = doc.data();
    const due = stepsToRemind(post, now);
    if (!due.length) continue;
    const pet = post.pet_name || 'seu pet';
    const batch = db.batch();
    // Várias etapas atrasadas viram um aviso só, o da mais recente.
    batch.set(db.collection('notifications').doc(), {
      user_id: post.adopter_uid,
      ...notice(texts, 'depois.lembrete', { pet, etapa: due[due.length - 1].title }),
      type: 'reminder',
      link: `/adocoes/${doc.ref.path.split('/')[1]}/${doc.id}`,
      actor_id: null,
      actor_name: null,
      read: false,
      read_at: null,
      created_at: FieldValue.serverTimestamp(),
      created_at_ms: now.getTime(),
    });
    batch.update(doc.ref, { reminded_steps: FieldValue.arrayUnion(...due.map((m) => m.source_milestone_index)) });
    try {
      await batch.commit();
      sent += 1;
    } catch (err) {
      logger.error('postAdoptionReminders', { path: doc.ref.path, err: String(err) });
    }
  }
  logger.info('postAdoptionReminders', { read: snap.docs.length, sent });
  return { sent };
}

module.exports = { runPostAdoptionReminders, stepsToRemind };
