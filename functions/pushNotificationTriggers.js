/**
 * @fileoverview Firestore triggers for push notification delivery (TASK-292).
 *
 * TASK-292: FCM v1 — Firebase Cloud Messaging.
 *
 * Three triggers:
 *   1. onAdoptionWorkflowCreated  → notify shelter admins
 *   2. onAdoptionWorkflowStatusUpdated → notify applicant (adopter)
 *   3. onKanbanTaskCreated        → notify assignee
 *
 * All triggers call `sendPushCore` directly. Nos de adoção o app já grava o
 * aviso no sino (adoptionService), então aqui sai só o push (`inApp: false`).
 *
 * LGPD: notifications are transactional (Art.7 IV); feature flag
 * SHELTER_FCM_V1 (default OFF) gates all sends.
 *
 * @module pushNotificationTriggers
 * @see TASK-292
 */

'use strict';

const { onDocumentCreated, onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { logger } = require('firebase-functions');
const { getMessaging } = require('firebase-admin/messaging');
const { getFirestore } = require('firebase-admin/firestore');
const {
  validateInput,
  sendPushCore,
  adoptionStaffUids,
  newApplicationPush,
  applicationStatusPush,
} = require('./sendPushNotificationCore.cjs');

const DATABASE_ID = 'viralata';
const REGION = 'southamerica-east1';
const FCM_FEATURE_FLAG_KEY = 'shelter_fcm_v1';

let _db = null;
function getDb() {
  if (!_db) _db = getFirestore(DATABASE_ID);
  return _db;
}

// ─── Feature flag helpers ─────────────────────────────────────────────────────

async function isFCMGloballyEnabled() {
  try {
    const snap = await getDb().collection('platform_config').doc('feature_flags').get();
    if (snap.exists) {
      return snap.data()?.[FCM_FEATURE_FLAG_KEY] === true;
    }
  } catch {
    // ignore
  }
  return false;
}

// ─── Helper: envio ────────────────────────────────────────────────────────────

async function dispatchPush({ actorUid, inApp, ...input }) {
  if (!(await isFCMGloballyEnabled())) {
    logger.info(`[pushTriggers] SHELTER_FCM_V1 is OFF — skipping push to ${input.recipientUid}`);
    return;
  }
  const validation = validateInput(input);
  if (!validation.ok) {
    logger.warn(`[pushTriggers] invalid input: ${validation.error}`);
    return;
  }
  await sendPushCore({
    db: getDb(),
    messaging: getMessaging(),
    logger,
    data: input,
    actorUid: actorUid || null,
    inApp,
  });
}

// ─── Trigger 1: onAdoptionWorkflowCreated ─────────────────────────────────────

/**
 * Fires when a new application is submitted in adoption_workflow.
 * Notifies admins and staff with the animals permission that a new application is pending review.
 *
 * onCreate `clubs/{clubId}/adoption_workflow/{applicationId}`
 */
exports.onAdoptionWorkflowCreated = onDocumentCreated(
  {
    document: 'clubs/{clubId}/adoption_workflow/{applicationId}',
    database: DATABASE_ID,
    region: REGION,
  },
  async (event) => {
    const { clubId, applicationId } = event.params;
    const data = event.data?.data();

    if (!data) return;

    try {
      const members = await getDb().collection('club_members').where('club_id', '==', clubId).get();
      const staff = adoptionStaffUids(members.docs.map((d) => d.data()))
        .filter((uid) => uid !== data.applicant_uid);
      const push = newApplicationPush(clubId, applicationId, data);
      await Promise.allSettled(staff.map((recipientUid) => dispatchPush({
        ...push, recipientUid, actorUid: data.applicant_uid, inApp: false,
      })));
    } catch (err) {
      logger.error('[pushTriggers] onAdoptionWorkflowCreated failed:', err);
    }
  },
);

// ─── Trigger 2: onAdoptionWorkflowStatusUpdated ───────────────────────────────

/**
 * Fires when the status of an adoption workflow changes.
 * Notifies the applicant (adopter) of the status change.
 *
 * onUpdate `clubs/{clubId}/adoption_workflow/{applicationId}`
 *
 * Skips: same status and `withdrawn` (decisão da própria pessoa).
 */
exports.onAdoptionWorkflowStatusUpdated = onDocumentUpdated(
  {
    document: 'clubs/{clubId}/adoption_workflow/{applicationId}',
    database: DATABASE_ID,
    region: REGION,
  },
  async (event) => {
    const { clubId, applicationId } = event.params;
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();

    if (!before || !after) return;

    const push = applicationStatusPush(clubId, applicationId, before, after);
    if (!push || !after.applicant_uid) return;

    try {
      await dispatchPush({ ...push, recipientUid: after.applicant_uid, inApp: false });
    } catch (err) {
      logger.error('[pushTriggers] onAdoptionWorkflowStatusUpdated failed:', err);
    }
  },
);

// ─── Trigger 3: onKanbanTaskCreated ──────────────────────────────────────────

/**
 * Fires when a new kanban task is created and assigned to someone.
 * Notifies the assignee.
 *
 * onCreate `clubs/{clubId}/kanban_tasks/{taskId}`
 *
 * Skips: tasks without an assignee_uid.
 */
exports.onKanbanTaskCreated = onDocumentCreated(
  {
    document: 'clubs/{clubId}/kanban_tasks/{taskId}',
    database: DATABASE_ID,
    region: REGION,
  },
  async (event) => {
    const { clubId, taskId } = event.params;
    const data = event.data?.data();

    if (!data) return;

    const assigneeUid = data.assignee_uid;
    if (!assigneeUid) return; // Unassigned task — skip

    try {
      const taskTitle = data.title || data.description || 'Nova tarefa';
      const taskType = data.type || 'tarefa';
      const truncatedTitle = String(taskTitle).slice(0, 80);

      await dispatchPush({
        recipientUid: assigneeUid,
        type: 'kanban_task_created',
        title: `Nova ${taskType}: ${truncatedTitle}`,
        body: `Uma tarefa foi atribuída a você no abrigo. Verifique os detalhes e o prazo.`,
        link: `/organizacoes/${clubId}/admin?tab=operational:tasks`,
        data: {
          clubId,
          taskId,
          taskType: data.type || '',
          dueDate: data.due_date || '',
        },
        actorUid: data.created_by_uid || null,
      });

      logger.info(`[pushTriggers] kanban_task_created → ${assigneeUid} for task ${taskId}`);
    } catch (err) {
      logger.error('[pushTriggers] onKanbanTaskCreated failed:', err);
    }
  },
);
