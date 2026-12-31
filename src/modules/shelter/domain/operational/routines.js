/**
 * Rotina diária e manutenção do abrigo. Puro, sem I/O.
 *
 * Portado de pickleball (arenas/domain/operations.js). Lá o checklist guarda o
 * que foi marcado no próprio documento e alguém precisa "virar o dia". Aqui a
 * rotina é só o modelo e cada dia tem o seu registro (`routine_runs`): o dia
 * novo nasce em branco sozinho e duas pessoas marcando juntas não se apagam.
 */
import { z } from 'zod';
import { genId } from './tasks';

export const ROUTINE_KIND_LABEL = Object.freeze({
  opening: 'Abertura',
  feeding: 'Alimentação',
  cleaning: 'Limpeza',
  health: 'Saúde',
  closing: 'Fechamento',
});

export const MAINTENANCE_PRIORITY_LABEL = Object.freeze({
  urgent: 'Urgente', high: 'Alta', medium: 'Média', low: 'Baixa',
});

export const MAINTENANCE_STATUS_LABEL = Object.freeze({
  pending: 'Pendente', in_progress: 'Em andamento', done: 'Concluída', cancelled: 'Cancelada',
});

export const HISTORY_DAYS = 7;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const text = (max, label) => z.string().trim().max(max, `${label}: no máximo ${max} caracteres.`);

/** 'AAAA-MM-DD' no fuso do aparelho. */
export function todayISO(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** 'AAAA-MM-DD' + n dias, sem depender do fuso. */
export function addDays(iso, n) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

export const formatDay = (iso) => String(iso || '').split('-').reverse().join('/');

/* ============================== Rotina ============================== */

export const routineSchema = z.object({
  title: text(120, 'Nome').min(1, 'Dê um nome à rotina.'),
  kind: z.enum(Object.keys(ROUTINE_KIND_LABEL)),
  items: z.array(text(200, 'Item').min(1))
    .min(1, 'Escreva pelo menos um item.')
    .max(60, 'No máximo 60 itens por rotina.'),
});

/** Item que continua com o mesmo texto mantém o id, e o que já foi marcado hoje. */
export function buildRoutineItems(titles, previous = []) {
  const known = new Map(previous.map((i) => [i.title, i.id]));
  return titles.map((title) => {
    const id = known.get(title) || genId('it');
    known.delete(title);
    return { id, title };
  });
}

export const runId = (routineId, date) => `${routineId}_${date}`;

/** O estado da rotina num dia. Sem registro, nada foi feito. */
export function routineState(routine, run) {
  const items = (routine?.items || []).map((i) => ({ ...i, done: run?.done?.[i.id] || null }));
  const done = items.filter((i) => i.done).length;
  return { items, done, total: items.length, complete: items.length > 0 && done === items.length };
}

/** Últimos dias com registro, do mais novo para o mais antigo. */
export function routineHistory(routineId, runs, today) {
  return runs
    .filter((r) => r.routine_id === routineId && r.date < today)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((r) => {
      const total = Number(r.total) || 0;
      const done = Math.min(Object.keys(r.done || {}).length, total);
      return { date: r.date, done, total, complete: total > 0 && done === total };
    });
}

/* ============================== Manutenção ============================== */

export const maintenanceSchema = z.object({
  title: text(200, 'Título').min(1, 'Diga o que precisa ser feito.'),
  description: text(1000, 'Detalhes').default(''),
  area: text(80, 'Local').default(''),
  priority: z.enum(Object.keys(MAINTENANCE_PRIORITY_LABEL)).default('medium'),
  closes_area: z.boolean().default(false),
  starts_on: z.string().default(''),
  ends_on: z.string().default(''),
}).superRefine((v, ctx) => {
  if (!v.closes_area) return;
  const fail = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message });
  // Marcar "interditar" sem dizer onde ou quando pareceria ter funcionado.
  if (!v.area) fail('area', 'Diga qual local fica interditado.');
  if (!ISO.test(v.starts_on)) fail('starts_on', 'Diga a partir de que dia o local fica interditado.');
  else if (v.ends_on && v.ends_on < v.starts_on) fail('ends_on', 'O fim não pode ser antes do início.');
}).transform((v) => (v.closes_area ? v : { ...v, starts_on: '', ends_on: '' }));

export const isMaintenanceOpen = (order) => ['pending', 'in_progress'].includes(order?.status);

/** O local está interditado hoje? Sem data final, vale até concluir a ordem. */
export function isAreaClosed(order, today) {
  return isMaintenanceOpen(order) && Boolean(order.closes_area)
    && order.starts_on <= today && (!order.ends_on || order.ends_on >= today);
}

const PRIORITY_ORDER = Object.keys(MAINTENANCE_PRIORITY_LABEL);
export const byPriority = (a, b) => PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority)
  || (a.created_at_ms || 0) - (b.created_at_ms || 0);
