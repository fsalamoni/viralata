/**
 * @fileoverview Tarefas do abrigo (`clubs/{clubId}/tasks/{taskId}`): fases,
 * validação e prazos. Puro, sem Firestore. O histórico fica no array
 * `activity` da própria tarefa.
 */
import { z } from 'zod';

export const TASK_PHASE = Object.freeze({
  PENDING: 'pending',
  IN_DEVELOPMENT: 'in_development',
  AWAITING_THIRD_PARTY: 'awaiting_third_party',
  DONE: 'done',
  ARCHIVED: 'archived',
});

export const OPEN_PHASES = [TASK_PHASE.PENDING, TASK_PHASE.IN_DEVELOPMENT, TASK_PHASE.AWAITING_THIRD_PARTY];

export const TASK_PHASE_LABEL = Object.freeze({
  [TASK_PHASE.PENDING]: 'A fazer',
  [TASK_PHASE.IN_DEVELOPMENT]: 'Em andamento',
  [TASK_PHASE.AWAITING_THIRD_PARTY]: 'Esperando retorno',
  [TASK_PHASE.DONE]: 'Concluídas',
  [TASK_PHASE.ARCHIVED]: 'Arquivadas',
});

/** Fase desconhecida (tarefa antiga) conta como "A fazer". */
export const phaseOf = (task) => (TASK_PHASE_LABEL[task?.phase] ? task.phase : TASK_PHASE.PENDING);
export const isOpenTask = (task) => OPEN_PHASES.includes(phaseOf(task));

const attachmentSchema = z.object({
  url: z.string().url(),
  name: z.string().max(200).default('anexo'),
  content_type: z.string().max(120).optional().nullable(),
  size: z.number().nonnegative().optional().nullable(),
});

/** Criar e editar. Só o título é obrigatório. */
export const taskSchema = z.object({
  title: z.string().trim().min(2, 'Escreva o que precisa ser feito.').max(200),
  description: z.string().trim().max(4000).default(''),
  due_at: z.string().nullable().default(null),
  responsible_uid: z.string().nullable().default(null),
  responsible_name: z.string().trim().max(160).nullable().default(null),
  attachments: z.array(attachmentSchema).max(20).default([]),
});

/** O que a tarefa está esperando de fora: resposta, documento, entrega. */
export const waitSchema = z.object({
  name: z.string().trim().min(1, 'Diga quem ou o que vocês esperam.').max(200),
  expected_return_at: z.string().nullable().default(null),
});

function toMillis(value) {
  if (!value) return null;
  if (typeof value === 'number') return value;
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  // Só a data (campo de prazo): vale até o fim do dia, no fuso de quem usa.
  // `new Date('2026-08-07')` seria meia-noite em UTC, ou seja, dia 6 no Brasil.
  const t = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T23:59:59` : value).getTime();
  return Number.isNaN(t) ? null : t;
}

/** Data em pt-BR, ou null. */
export function formatTaskDate(value) {
  const ms = toMillis(value);
  return ms == null ? null : new Date(ms).toLocaleDateString('pt-BR');
}

const isPast = (value, now) => { const ms = toMillis(value); return ms != null && ms < now; };

/** O retorno que a tarefa espera agora (o último registrado), ou null. */
export function currentWait(task) {
  if (phaseOf(task) !== TASK_PHASE.AWAITING_THIRD_PARTY) return null;
  return task.third_parties?.at(-1) || null;
}

/** Passou da data em que o retorno era esperado. */
export const isWaitOverdue = (task, now = Date.now()) => isPast(currentWait(task)?.expected_return_at, now);

/** Tarefa aberta com o prazo vencido. */
export const isTaskOverdue = (task, now = Date.now()) => isOpenTask(task) && isPast(task?.due_at, now);

/** Abertas: prazo mais próximo primeiro, depois as mais novas. Encerradas: a última encerrada primeiro. */
export function sortTasks(tasks) {
  const end = (t) => toMillis(t.done_at || t.archived_at) || 0;
  return [...tasks].sort((a, b) => (isOpenTask(a) && isOpenTask(b)
    ? (toMillis(a.due_at) ?? Infinity) - (toMillis(b.due_at) ?? Infinity) || (toMillis(b.created_at) || 0) - (toMillis(a.created_at) || 0)
    : end(b) - end(a)));
}

export function genId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export const actorName = (actor) => actor?.name || actor?.displayName || 'Membro';

/** Entrada do histórico da tarefa. */
export function buildActivity(type, actor, message) {
  return {
    id: genId('act'), type, at: new Date().toISOString(), by_uid: actor?.uid || null, by_name: actorName(actor), message,
  };
}
