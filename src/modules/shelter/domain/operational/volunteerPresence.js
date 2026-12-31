/**
 * Presença por QR (SHELTER_QR_CHECKIN_V1). Reaproveita a ideia do totem de
 * chegada do pickleball (`arenas/domain/checkin.js`), sem coleção nova: a
 * chegada é a própria participação do voluntário.
 *
 * O código impresso não prova que a pessoa está no local; ele só leva à tela
 * certa. A hora gravada pelo servidor (`created_at`) e a lista da equipe são a
 * conferência.
 */

/** Passou disso sem saída, a pessoa esqueceu de registrar. Cobre plantão noturno. */
export const FORGOTTEN_AFTER_H = 14;

const HOUR_MS = 60 * 60 * 1000;

export const presencePath = (clubId) => `/voluntarios/presenca/${clubId}`;

/** Chegada antiga sem saída: a hora precisa ser informada, não pode ser a de agora. */
export const isForgotten = (p, now = new Date()) => Boolean(p?.check_in) && !p.check_out
  && now - new Date(p.check_in) > FORGOTTEN_AFTER_H * HOUR_MS;

const sameDay = (iso, now) => Boolean(iso) && new Date(iso).toDateString() === now.toDateString();

/**
 * O que mostrar para quem abriu a tela agora.
 * - `forgotten`: chegada antiga sem saída (resolve-se antes do resto)
 * - `current`: está no abrigo agora
 * - `expected`: marcado para hoje e ainda sem chegada
 * - `hoursToday`: já concluído hoje
 */
export function presenceState(participations = [], now = new Date()) {
  const open = participations.filter((p) => p.check_in && !p.check_out);
  return {
    forgotten: open.find((p) => isForgotten(p, now)) || null,
    current: open.find((p) => !isForgotten(p, now)) || null,
    expected: participations
      .filter((p) => !p.check_in && !p.check_out && sameDay(p.event_date, now))
      .sort((a, b) => a.event_date.localeCompare(b.event_date)),
    hoursToday: participations
      .filter((p) => p.check_out && sameDay(p.check_in, now))
      .reduce((sum, p) => sum + (p.hours_logged || 0), 0),
  };
}

/** Saída informada depois ("saí às 18:30"): no dia da chegada ou na madrugada seguinte. */
export function forgottenExitAt(checkIn, hhmm, now = new Date()) {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm || '');
  if (!match) throw new Error('Informe a hora em que você saiu.');
  const start = new Date(checkIn);
  start.setSeconds(0, 0); // a pessoa informa só hora e minuto
  const exit = new Date(start);
  exit.setHours(Number(match[1]), Number(match[2]), 0, 0);
  if (exit < start) exit.setDate(exit.getDate() + 1);
  if (exit > now) throw new Error('Essa hora ainda não chegou. Confira o horário de saída.');
  if (exit - start > FORGOTTEN_AFTER_H * HOUR_MS) throw new Error('Confira o horário: a saída ficou antes da chegada ou muito depois dela.');
  return exit.toISOString();
}
