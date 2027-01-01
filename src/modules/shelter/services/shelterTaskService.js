/**
 * @fileoverview Tarefas do abrigo: `clubs/{clubId}/tasks/{taskId}`.
 *
 * Toda mudança acrescenta uma linha ao histórico da tarefa (`activity`) e ao
 * registro de auditoria da plataforma. Quem pode o quê está em `firestore.rules`:
 * a equipe toda cria e muda; excluir exige cuidar dos animais ou administrar.
 */
import {
  addDoc, arrayUnion, collection, collectionGroup, deleteDoc, doc, getDocs, limit, orderBy, query,
  serverTimestamp, updateDoc, where,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { notice } from '@/core/lib/appearanceStore';
import { createAuditLog } from '@/core/services/auditService';
import { createNotification } from '@/core/services/notificationService';
import {
  OPEN_PHASES, TASK_PHASE, TASK_PHASE_LABEL, actorName, buildActivity, genId, isOpenTask, taskSchema, waitSchema,
} from '@/modules/shelter/domain/operational/tasks';

const tasksCol = (clubId) => collection(db, 'clubs', clubId, 'tasks');
const taskRef = (clubId, taskId) => doc(db, 'clubs', clubId, 'tasks', taskId);
const read = async (q) => (await getDocs(q)).docs.map((d) => ({ id: d.id, ...d.data() }));

function audit(clubId, taskId, actor, action, details = {}) {
  createAuditLog({ action: `task_${action}`, clubId, uid: actor?.uid, metadata: { taskId, ...details } }).catch(() => {});
}

/** O aviso leva a "Minhas tarefas", que abre para quem não tem acesso ao painel. */
function notifyResponsible(actor, { responsible_uid: userId, title }) {
  return createNotification({
    userId, ...notice('equipe.tarefa', { tarefa: title }), link: '/perfil#tarefas', actor,
  });
}

/** Todas as abertas e as 50 concluídas por último. */
export async function listTasks(clubId) {
  if (!db) return [];
  const [open, done] = await Promise.all([
    read(query(tasksCol(clubId), where('phase', 'in', OPEN_PHASES))),
    read(query(tasksCol(clubId), orderBy('done_at', 'desc'), limit(50))),
  ]);
  return [...open, ...done.filter((t) => t.phase === TASK_PHASE.DONE)];
}

export async function listArchivedTasks(clubId) {
  if (!db) return [];
  const tasks = await read(query(tasksCol(clubId), orderBy('archived_at', 'desc'), limit(50)));
  return tasks.filter((t) => t.phase === TASK_PHASE.ARCHIVED);
}

/** Tarefas abertas em que `uid` é responsável, em todos os abrigos. */
export async function listMyTasks(uid) {
  if (!db || !uid) return [];
  // ponytail: 100 mais recentes; paginar se alguém passar disso.
  const tasks = await read(query(
    collectionGroup(db, 'tasks'),
    where('responsible_uid', '==', uid),
    orderBy('created_at', 'desc'),
    limit(100),
  ));
  return tasks.filter(isOpenTask);
}

export async function createTask(clubId, actor, payload) {
  const data = taskSchema.parse(payload);
  const ref = await addDoc(tasksCol(clubId), {
    ...data,
    shelter_club_id: clubId,
    phase: TASK_PHASE.PENDING,
    third_parties: [],
    done_at: null,
    archived_at: null,
    activity: [buildActivity('created', actor, data.responsible_name ? `Criou a tarefa, com ${data.responsible_name}` : 'Criou a tarefa')],
    created_by_uid: actor.uid,
    created_by_name: actorName(actor),
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  audit(clubId, ref.id, actor, 'created', { title: data.title });
  await notifyResponsible(actor, data);
  return ref.id;
}

export async function updateTask(clubId, task, actor, payload) {
  const data = taskSchema.parse(payload);
  const handed = (data.responsible_name || '') !== (task.responsible_name || '') || data.responsible_uid !== (task.responsible_uid || null);
  const message = handed ? `Mudou quem faz: ${data.responsible_name || 'ninguém ainda'}` : 'Editou a tarefa';
  await updateDoc(taskRef(clubId, task.id), {
    ...data, activity: arrayUnion(buildActivity('edited', actor, message)), updated_at: serverTimestamp(),
  });
  audit(clubId, task.id, actor, 'edited');
  if (handed) await notifyResponsible(actor, data);
}

/**
 * Muda a fase. Quem começa uma tarefa sem ninguém fica com ela. `wait` diz o
 * que a tarefa passa a esperar; sem ele, volta a valer o último registrado.
 */
export async function moveTask(clubId, task, actor, { toPhase, wait }) {
  const now = new Date().toISOString();
  const patch = {
    phase: toPhase,
    done_at: toPhase === TASK_PHASE.DONE ? now : null,
    archived_at: toPhase === TASK_PHASE.ARCHIVED ? now : null,
    updated_at: serverTimestamp(),
  };
  let message = `Passou para "${TASK_PHASE_LABEL[toPhase]}"`;
  if (toPhase === TASK_PHASE.IN_DEVELOPMENT && !task.responsible_name) {
    patch.responsible_uid = actor.uid;
    patch.responsible_name = actorName(actor);
    message = 'Ficou com a tarefa';
  }
  if (wait) {
    const data = waitSchema.parse(wait);
    patch.third_parties = arrayUnion({ id: genId('tp'), created_at: now, ...data });
    message = `Esperando: ${data.name}`;
  }
  patch.activity = arrayUnion(buildActivity('moved', actor, message));
  await updateDoc(taskRef(clubId, task.id), patch);
  audit(clubId, task.id, actor, 'moved', { from: task.phase, to: toPhase });
}

export async function deleteTask(clubId, task, actor) {
  await deleteDoc(taskRef(clubId, task.id));
  audit(clubId, task.id, actor, 'deleted', { title: task.title });
}
