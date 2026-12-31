/**
 * @fileoverview petOpsScheduling — lógica pura de agendamento/proximidade
 * das tabelas operacionais do abrigo (SHELTER_PET_OPS_TABLES_V1).
 *
 * Modelo uniforme para TODAS as subcoleções operacionais do pet
 * (medications, vet_visits, treatments, health_records, care_log,
 * adopters_history, devolutions):
 *
 *  - Cada registro tem um campo de data NATIVO (ex.: `visit_date`,
 *    `start_date`, `care_date`, `devolution_date`).
 *  - Um registro pode ser AGENDADO para o futuro via o campo opcional
 *    `scheduled_for` (ISO date, YYYY-MM-DD ou ISO datetime).
 *  - `completed_at` (ISO) marca um agendamento como já realizado.
 *
 * A "data efetiva" de um registro é `scheduled_for ?? <campo nativo>`.
 *
 * Status derivado (sem persistir — calculado em runtime):
 *  - `ongoing`   : medicação ou tratamento já começado e ainda sem fim.
 *  - `done`      : realizado — com `completed_at`, ou sem agendamento e com
 *                  data efetiva hoje/no passado.
 *  - `scheduled` : agendado para o futuro (via `scheduled_for` OU apenas com
 *                  o campo de data nativo no futuro), ainda não realizado.
 *  - `overdue`   : agendado via `scheduled_for` no passado, não realizado.
 *
 * Observação: um registro com `scheduled_for` no passado é "atrasado"
 * (foi explicitamente agendado e não cumprido). Já um registro SEM
 * `scheduled_for`, só com o campo nativo, no passado é "realizado" — não
 * há como saber que foi "perdido"; no futuro é "agendado".
 *
 * Nada aqui toca Firestore nem React — é lógica pura e testável.
 */

import { todayISO } from '@/core/utils/time';
import { parseTimestamp } from '@/core/utils/timestamp';

export const PET_OPS_RECORD_STATUS = Object.freeze({
  DONE: 'done',
  ONGOING: 'ongoing',
  SCHEDULED: 'scheduled',
  OVERDUE: 'overdue',
});

export const PET_OPS_STATUS_LABELS = Object.freeze({
  done: 'Realizada',
  ongoing: 'Em andamento',
  scheduled: 'Agendada',
  overdue: 'Atrasada',
});

export const PET_OPS_STATUS_TONES = Object.freeze({
  done: 'bg-muted text-muted-foreground',
  ongoing: 'bg-primary/10 text-primary',
  scheduled: 'bg-accent/15 text-accent dark:text-accent-foreground',
  overdue: 'bg-destructive/10 text-destructive',
});

/** Janela (em dias) para considerar um agendamento "próximo". */
export const PROXIMITY_WINDOW_DAYS = 7;

/** Só a data ('2026-12-31') vale como meia-noite local, não em UTC, que no Brasil é a véspera. */
export const toDate = parseTimestamp;

/**
 * Início do dia (00:00:00.000 local) de um Date — para comparações por
 * dia sem sofrer com horas.
 * @param {Date} d
 * @returns {Date}
 */
export function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/**
 * Diferença em dias inteiros entre `target` e `ref` (target - ref),
 * comparando por dia. Positivo = target no futuro.
 * @param {Date} target
 * @param {Date} [ref=new Date()]
 * @returns {number}
 */
export function daysUntil(target, ref = new Date()) {
  const a = startOfDay(target).getTime();
  const b = startOfDay(ref).getTime();
  return Math.round((a - b) / 86400000);
}

/**
 * Data efetiva de um registro: `scheduled_for` se houver, senão o campo
 * nativo indicado por `dateField`.
 * @param {object} record
 * @param {string} dateField
 * @returns {Date|null}
 */
export function effectiveDate(record, dateField) {
  if (!record) return null;
  return toDate(record.scheduled_for) ?? toDate(record?.[dateField]);
}

/**
 * Um registro é "agendado" se tem `scheduled_for` e ainda não foi
 * marcado como realizado (`completed_at`).
 * @param {object} record
 * @returns {boolean}
 */
export function isScheduled(record) {
  return Boolean(record?.scheduled_for) && !record?.completed_at;
}

/** Só medicação e tratamento têm `start_date`: duram até o fim marcado ou até alguém encerrar. */
export const lasts = (dateField) => dateField === 'start_date';

/** Já começou, não passou do fim e ninguém encerrou. */
export function isOngoing(record, now = new Date()) {
  const start = toDate(record?.start_date);
  const end = toDate(record?.end_date);
  return !record?.completed_at && ['active', 'in_progress', undefined, null].includes(record?.status)
    && Boolean(start) && daysUntil(start, now) <= 0 && !(end && daysUntil(end, now) < 0);
}

/**
 * Status derivado do registro (done | ongoing | scheduled | overdue).
 *
 * Ordem de decisão:
 *  0. Medicação e tratamento (`start_date`) → em andamento, agendado ou encerrado.
 *  1. `completed_at` → done (agendamento cumprido).
 *  2. `scheduled_for` presente → overdue se no passado, senão scheduled.
 *  3. Só o campo nativo (`dateField`) → scheduled se no futuro, senão done.
 *
 * O `dateField` é opcional para retrocompatibilidade; sem ele, registros
 * sem `scheduled_for` são sempre tratados como realizados.
 *
 * @param {object} record
 * @param {Date} [now=new Date()]
 * @param {string} [dateField] campo de data nativo do registro
 * @returns {'done'|'ongoing'|'scheduled'|'overdue'}
 */
export function recordStatus(record, now = new Date(), dateField) {
  if (record?.completed_at) return PET_OPS_RECORD_STATUS.DONE;
  if (lasts(dateField)) {
    if (isOngoing(record, now)) return PET_OPS_RECORD_STATUS.ONGOING;
    const start = toDate(record?.start_date);
    return start && daysUntil(start, now) > 0 ? PET_OPS_RECORD_STATUS.SCHEDULED : PET_OPS_RECORD_STATUS.DONE;
  }
  if (record?.scheduled_for) {
    const when = toDate(record.scheduled_for);
    if (!when) return PET_OPS_RECORD_STATUS.SCHEDULED;
    return daysUntil(when, now) < 0
      ? PET_OPS_RECORD_STATUS.OVERDUE
      : PET_OPS_RECORD_STATUS.SCHEDULED;
  }
  const native = dateField ? toDate(record?.[dateField]) : null;
  if (!native) return PET_OPS_RECORD_STATUS.DONE;
  return daysUntil(native, now) > 0
    ? PET_OPS_RECORD_STATUS.SCHEDULED
    : PET_OPS_RECORD_STATUS.DONE;
}

/**
 * Um agendamento está "próximo" se é hoje ou dentro de PROXIMITY_WINDOW_DAYS.
 * (Atrasados não contam como "próximos" — têm alerta próprio.)
 * @param {object} record
 * @param {Date} [now=new Date()]
 * @param {number} [windowDays=PROXIMITY_WINDOW_DAYS]
 * @param {string} [dateField]
 * @returns {boolean}
 */
export function isUpcoming(record, now = new Date(), windowDays = PROXIMITY_WINDOW_DAYS, dateField) {
  if (recordStatus(record, now, dateField) !== PET_OPS_RECORD_STATUS.SCHEDULED) return false;
  const when = effectiveDate(record, dateField);
  if (!when) return false;
  const d = daysUntil(when, now);
  return d >= 0 && d <= windowDays;
}

/**
 * Resumo de alertas de uma lista de registros: quantos próximos e quantos
 * atrasados. Útil para o banner no topo da tabela.
 * @param {object[]} records
 * @param {Date} [now=new Date()]
 * @param {number} [windowDays=PROXIMITY_WINDOW_DAYS]
 * @param {string} [dateField]
 * @returns {{upcoming: number, overdue: number}}
 */
export function summarizeAlerts(records = [], now = new Date(), windowDays = PROXIMITY_WINDOW_DAYS, dateField) {
  let upcoming = 0;
  let overdue = 0;
  for (const r of records) {
    const st = recordStatus(r, now, dateField);
    if (st === PET_OPS_RECORD_STATUS.OVERDUE) overdue += 1;
    else if (st === PET_OPS_RECORD_STATUS.SCHEDULED && isUpcoming(r, now, windowDays, dateField)) upcoming += 1;
  }
  return { upcoming, overdue };
}

/**
 * O agendamento sai da própria data: no futuro, o registro fica agendado (e
 * atrasa se ninguém concluir); hoje ou no passado, já foi feito. Na edição,
 * mexer em outro campo de um agendado ou atrasado não conclui o registro.
 * @param {object} payload
 * @param {string} dateField
 * @param {object|null} [record] registro que está sendo editado
 * @param {Date} [now=new Date()]
 * @returns {object} novo payload
 */
export function applyScheduling(payload, dateField, record = null, now = new Date()) {
  const date = payload?.[dateField] || null;
  const when = toDate(date);
  const future = Boolean(when) && daysUntil(when, now) > 0;
  const untouched = isScheduled(record) && Boolean(when) && daysUntil(when, toDate(record.scheduled_for)) === 0;
  if (future || untouched) return { ...payload, scheduled_for: date, completed_at: null };
  return record ? { ...payload, scheduled_for: null } : { ...payload };
}

/** O que muda no registro ao concluir. Remédio e tratamento encerram com data de fim, que a edição desfaz. */
export function completion(dateField) {
  return {
    scheduled_for: null,
    ...(lasts(dateField) ? { status: 'completed', end_date: todayISO() } : { completed_at: new Date().toISOString() }),
  };
}

/** Próxima vez de um cuidado que se repete. Só o mais recente de cada tipo conta: os anteriores já se repetiram. */
export function nextCareDate(care, all = []) {
  const date = toDate(care?.care_date);
  if (!date || !(care.frequency_days > 0) || isScheduled(care)) return null;
  if (all.some((r) => r.care_type === care.care_type && toDate(r.care_date) > date)) return null;
  const next = startOfDay(date);
  next.setDate(next.getDate() + Number(care.frequency_days));
  return next;
}

/**
 * Rótulo humano de proximidade para um agendamento (PT-BR).
 * Ex.: "hoje", "amanhã", "em 3 dias", "atrasada há 2 dias".
 * Retorna '' para registros já realizados.
 * @param {object} record
 * @param {Date} [now=new Date()]
 * @param {string} [dateField]
 * @returns {string}
 */
export function proximityLabel(record, now = new Date(), dateField) {
  const st = recordStatus(record, now, dateField);
  if (st === PET_OPS_RECORD_STATUS.DONE || st === PET_OPS_RECORD_STATUS.ONGOING) return '';
  const when = effectiveDate(record, dateField);
  if (!when) return '';
  const d = daysUntil(when, now);
  if (d === 0) return 'hoje';
  if (d === 1) return 'amanhã';
  if (d > 1) return `em ${d} dias`;
  if (d === -1) return 'atrasada há 1 dia';
  return `atrasada há ${Math.abs(d)} dias`;
}
