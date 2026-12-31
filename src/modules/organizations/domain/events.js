/** Regras puras dos eventos do abrigo (`club_events`). */
import { RSVP_STATUS } from './constants';

const time = (value) => new Date(value).getTime();
const startOfDay = (now) => new Date(now).setHours(0, 0, 0, 0);

/** Data que representa o evento: a próxima da lista ou, se todas passaram, a última. */
export function nextEventDate(dates, now = Date.now()) {
  const sorted = dates.filter((d) => Number.isFinite(time(d))).sort((a, b) => time(a) - time(b));
  return sorted.find((d) => time(d) >= startOfDay(now)) || sorted[sorted.length - 1] || null;
}

/** Separa o que ainda vem (ou está sem data) do que já passou, mais recente primeiro. */
export function splitEvents(events, now = Date.now()) {
  const isPast = (e) => !!e.starts_at && time(e.starts_at) < startOfDay(now);
  return {
    upcoming: events.filter((e) => !isPast(e)),
    past: events.filter(isPast).sort((a, b) => time(b.starts_at) - time(a.starts_at)),
  };
}

/** Resposta geral de quem respondeu várias datas: vai a uma, vai ao evento. */
export function overallRsvp(statuses, fallback) {
  return [RSVP_STATUS.GOING, RSVP_STATUS.MAYBE].find((s) => statuses.includes(s)) || fallback;
}

/** "sáb., 9 de jan. de 2027, 14:00" */
export function formatEventDate(value) {
  const d = new Date(value || NaN);
  if (Number.isNaN(d.getTime())) return 'Data a combinar';
  return d.toLocaleString('pt-BR', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}
