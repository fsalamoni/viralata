/**
 * @fileoverview Cloud Function triggers: notificações de comunidade (TASK-336).
 *
 * Quatro triggers reativos seguindo o padrão Core/Trigger.
 * A lógica pura está em `communityNotificationsCore.cjs`; esta módulo
 * confere a chave `community_notices_v1` (serverFlags.js; desligada por padrão)
 * e guarda as falhas. Os gatilhos ficam em `index.js`.
 *
 * Triggers:
 *   1. onCommunityPostCreated
 *      → onCreate community_posts/{postId}
 *      → Notifica admins da comunidade (exceto o autor).
 *
 *   2. onCommunityPostLiked
 *      → onCreate community_post_likes/{likeId}
 *      → Notifica o autor do post (exceto auto-like).
 *
 *   3. onCommunityPostCommented
 *      → onCreate community_post_comments/{commentId}
 *      → Notifica o autor do post e outros comentadores (exceto auto-comment).
 *
 *   4. onCommunityEventCreated
 *      → onCreate community_events/{eventId}
 *      → Notifica admins da comunidade (exceto o criador).
 *
 * Idempotência: dedup determinístico via sha256(parts).slice(0, 16)
 * dentro de transação Firestore.
 *
 * @see docs/SHELTER_MGMT_ROADMAP.md § Fase 4-int
 * @see functions/communityNotificationsCore.cjs
 */

'use strict';

const { getFirestore } = require('firebase-admin/firestore');
const { initializeApp } = require('firebase-admin/app');
const {
  runOnCommunityPostCreated,
  runOnCommunityPostLiked,
  runOnCommunityPostCommented,
  runOnCommunityEventCreated,
} = require('./communityNotificationsCore');
const { getServerFlags } = require('./serverFlags');

const DATABASE_ID = 'viralata';

// Inicializa app lazy para evitar "default Firebase app does not exist" quando
// este módulo é required antes do index.js chamar initializeApp().
if (!global.__viralataInitialized) {
  initializeApp();
  global.__viralataInitialized = true;
}
const db = getFirestore(DATABASE_ID);
const DLQ_COLLECTION = 'dlq_community_notifications';

async function sendToDLQ(triggerName, payload, error) {
  try {
    await db.collection(DLQ_COLLECTION).add({
      trigger: triggerName,
      payload,
      error: { message: error?.message || String(error), stack: error?.stack || null },
      failed_at: new Date().toISOString(),
      retry_count: 0,
    });
  } catch (_) {
    // best-effort
  }
}

/** Só age com a chave ligada; falha vai para a fila de erros e para o log. */
function guarded(name, run) {
  return async (event) => {
    if ((await getServerFlags(db)).community_notices_v1 !== true) return { notified: 0, reason: 'flag_off' };
    try {
      return await run(db, event);
    } catch (e) {
      await sendToDLQ(name, { docId: event.data?.id }, e);
      throw e;
    }
  };
}

module.exports = {
  runOnCommunityPostCreatedSafe: guarded('onCommunityPostCreated', runOnCommunityPostCreated),
  runOnCommunityPostLikedSafe: guarded('onCommunityPostLiked', runOnCommunityPostLiked),
  runOnCommunityPostCommentedSafe: guarded('onCommunityPostCommented', runOnCommunityPostCommented),
  runOnCommunityEventCreatedSafe: guarded('onCommunityEventCreated', runOnCommunityEventCreated),
};
