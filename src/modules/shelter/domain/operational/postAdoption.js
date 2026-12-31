/**
 * Acompanhamento depois da adoção: `clubs/{clubId}/post_adoption/{applicationId}`.
 *
 * O registro nasce quando o abrigo conclui a adoção, com as datas em que a
 * família conta como o pet está. As respostas ficam em `check_ins`, com o
 * índice da etapa como chave.
 */
import { z } from 'zod';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Prazos do termo de adoção (cláusulas 2.4 e 5.3). Mudou lá, muda aqui. */
export const FOLLOW_UP_PLAN = Object.freeze([
  { days_after: 21, title: 'Três semanas' },
  { days_after: 90, title: 'Três meses' },
  { days_after: 365, title: 'Um ano' },
  { days_after: 730, title: 'Dois anos' },
  { days_after: 1095, title: 'Três anos' },
]);

export const CHECK_IN_MOODS = Object.freeze([
  { value: 'ok', label: 'Tudo bem' },
  { value: 'doubts', label: 'Tenho dúvidas' },
  { value: 'help', label: 'Preciso de ajuda' },
]);

export const checkInMoodLabel = (value) => CHECK_IN_MOODS.find((m) => m.value === value)?.label || '';

/** Resposta da família a uma etapa. */
export const checkInSchema = z.object({
  mood: z.enum(CHECK_IN_MOODS.map((m) => m.value)),
  note: z.string().trim().max(1000).optional(),
  photo_url: z.string().url().max(2000).optional(),
}).strict();

/** Etapas com data, a partir do dia da entrega (ISO). */
export function buildFollowUpPlan(adoptionDate) {
  return FOLLOW_UP_PLAN.map((step, index) => {
    const due = new Date(adoptionDate);
    due.setDate(due.getDate() + step.days_after);
    return { ...step, source_milestone_index: index, scheduled_for: due.toISOString() };
  });
}

/**
 * Etapas prontas para a tela.
 * `state`: `done` (respondida), `due` (já pode responder) ou `upcoming`.
 * `late`: passou mais de uma semana sem resposta.
 */
export function followUpSteps(post, now = new Date()) {
  return (post?.milestones || []).map((m, i) => {
    const index = m.source_milestone_index ?? i;
    const dueAt = new Date(m.scheduled_for);
    const checkIn = post.check_ins?.[index] || null;
    const state = checkIn ? 'done' : dueAt <= now ? 'due' : 'upcoming';
    return { index, title: m.title, dueAt, checkIn, state, late: state === 'due' && now - dueAt > 7 * DAY_MS };
  });
}

/** Etapas que já venceram e a família ainda não respondeu. */
export function pendingFollowUps(post, now = new Date()) {
  if (post?.status !== 'active') return [];
  return followUpSteps(post, now).filter((s) => s.state === 'due');
}
