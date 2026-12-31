/**
 * Gatilhos de aviso (TASK-292).
 *   - onNotificationCreated: leva cada aviso do sino ao celular e ao e-mail.
 *   - onKanbanTaskCreated: avisa quem recebeu uma tarefa do abrigo.
 * Tudo desligado sem as chaves do servidor (serverFlags.js).
 */
'use strict';

const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { logger } = require('firebase-functions');
const { getMessaging } = require('firebase-admin/messaging');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getServerFlags } = require('./serverFlags');
const { deliverNotification } = require('./notificationDelivery');

const options = { database: 'viralata', region: 'southamerica-east1' };
const getDb = () => getFirestore('viralata');

exports.onNotificationCreated = onDocumentCreated(
  { ...options, document: 'notifications/{notificationId}' },
  async (event) => {
    try {
      await deliverNotification({
        db: getDb(),
        messaging: getMessaging,
        logger,
        id: event.params.notificationId,
        notification: event.data?.data(),
      });
    } catch (err) {
      logger.error('onNotificationCreated', { err: String(err) });
    }
  },
);

exports.onKanbanTaskCreated = onDocumentCreated(
  { ...options, document: 'clubs/{clubId}/kanban_tasks/{taskId}' },
  async (event) => {
    const { clubId, taskId } = event.params;
    const task = event.data?.data();
    if (!task?.assignee_uid || task.assignee_uid === task.created_by_uid) return;
    try {
      const db = getDb();
      if ((await getServerFlags(db)).shelter_fcm_v1 !== true) return;
      // Id fixo: o gatilho pode rodar mais de uma vez.
      await db.collection('notifications').doc(`task_${taskId}`).set({
        user_id: task.assignee_uid,
        title: 'Nova tarefa para você',
        message: String(task.title || task.description || 'Uma tarefa do abrigo').slice(0, 300),
        type: 'kanban_task_created',
        link: `/organizacoes/${clubId}/admin?tab=operational:tasks`,
        actor_id: task.created_by_uid || null,
        actor_name: null,
        read: false,
        read_at: null,
        created_at: FieldValue.serverTimestamp(),
        created_at_ms: Date.now(),
      });
    } catch (err) {
      logger.error('onKanbanTaskCreated', { err: String(err) });
    }
  },
);
