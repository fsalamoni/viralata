/**
 * Feiras de adoção do abrigo: `clubs/{clubId}/exhibitions/{id}`, com as
 * subcoleções `shifts` (escalas) e `post_event_log` (para onde cada animal foi).
 * No banco e nas rotas o nome é "exhibition"/"vitrine"; na tela, sempre "feira".
 *
 * A pessoa só marca, encerra ou cancela. "Acontecendo agora" e "falta encerrar"
 * saem das datas (`exhibitionPhase`), sem depender de alguém apertar "iniciar".
 */
import { z } from 'zod';

// `active` ficou de quando havia o botão "Iniciar": ainda existe em feiras antigas.
export const EXHIBITION_STATUS = Object.freeze(['scheduled', 'active', 'completed', 'cancelled']);

export function isExhibitionTerminal(status) {
  return status === 'completed' || status === 'cancelled';
}

export const EXHIBITION_PHASE_LABELS = Object.freeze({
  scheduled: 'Marcada',
  now: 'Acontecendo agora',
  to_close: 'Falta encerrar',
  completed: 'Encerrada',
  cancelled: 'Cancelada',
});

export function exhibitionPhase(exhibition, now = new Date()) {
  if (isExhibitionTerminal(exhibition.status)) return exhibition.status;
  if (new Date(exhibition.datetime_end) < now) return 'to_close';
  return new Date(exhibition.datetime_start) <= now ? 'now' : 'scheduled';
}

/** Abertas (a mais próxima primeiro) e as que já acabaram (a mais recente primeiro). */
export function splitExhibitions(list) {
  const byStart = (a, b) => String(a.datetime_start).localeCompare(String(b.datetime_start));
  return {
    open: list.filter((e) => !isExhibitionTerminal(e.status)).sort(byStart),
    past: list.filter((e) => isExhibitionTerminal(e.status)).sort((a, b) => byStart(b, a)),
  };
}

// ─── Escalas ────────────────────────────────────────────────────────────

export const SHIFT_ROLES = Object.freeze([
  'carregamento', 'transporte_ida', 'transporte_volta', 'cuidador', 'recepcao',
]);

export const SHIFT_ROLE_LABELS = Object.freeze({
  carregamento: 'Carregar e montar',
  transporte_ida: 'Levar os animais',
  transporte_volta: 'Trazer os animais de volta',
  cuidador: 'Cuidar dos animais',
  recepcao: 'Receber o público',
});

// ─── Destino de cada animal ─────────────────────────────────────────────

export const POST_EVENT_DESTINATIONS = Object.freeze([
  'returned_to_shelter', 'adopted', 'transferred', 'died',
]);

export const POST_EVENT_DESTINATION_LABELS = Object.freeze({
  returned_to_shelter: 'Voltou ao abrigo',
  adopted: 'Foi adotado',
  transferred: 'Foi para outro lar ou abrigo',
  died: 'Faleceu',
});

/** Situação do cadastro do pet depois da feira. Quem voltou ou mudou de lar fica como está. */
export const DESTINATION_PET_STATUS = Object.freeze({ adopted: 'adopted', died: 'unavailable' });

// ─── Schemas ────────────────────────────────────────────────────────────

const id = z.string().min(1).max(128);
const title = z.string().min(3).max(200);
const text = z.string().max(2000);
const venue = z.object({
  address: z.string().min(3).max(300),
  place_id: z.string().max(300).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
}).strict();
const endAfterStart = (start, end) => [
  (data) => new Date(data[end]) > new Date(data[start]),
  { message: 'O fim precisa ser depois do começo.', path: [end] },
];

/** `description` aparece na página pública; `notes` fica só com a equipe. */
export const createExhibitionSchema = z.object({
  shelter_club_id: id,
  title,
  organizer_uid: id,
  organizer_name: z.string().max(200).optional(),
  venue,
  datetime_start: z.string().datetime(),
  datetime_end: z.string().datetime(),
  requires_volunteers: z.boolean().default(false),
  description: text.optional(),
  notes: text.optional(),
}).strict().refine(...endAfterStart('datetime_start', 'datetime_end'));

export const updateExhibitionSchema = z.object({
  title,
  venue,
  datetime_start: z.string().datetime(),
  datetime_end: z.string().datetime(),
  requires_volunteers: z.boolean(),
  description: text,
  notes: text,
}).partial().strict();

/** Animal de outro abrigo ou de fora: basta o nome. O código é gerado. */
export const externalPetSchema = z.object({
  pet_id: id,
  owner_shelter_id: id.optional(),
  owner_shelter_name: z.string().max(200).optional(),
  name: z.string().min(1).max(120),
  species: z.enum(['dog', 'cat', 'bird', 'other']).optional(),
  notes: z.string().max(500).optional(),
}).strict();

export const exhibitionPetIdsSchema = z.array(id).max(200, 'Uma feira aceita até 200 animais.');

export const createShiftSchema = z.object({
  start_at: z.string().datetime(),
  end_at: z.string().datetime(),
  role: z.enum(SHIFT_ROLES),
  slots_total: z.number().int().min(1).max(1000),
  notes: z.string().max(500).optional(),
}).strict().refine(...endAfterStart('start_at', 'end_at'));

export const petDestinationSchema = z.object({
  pet_id: id,
  pet_origin: z.enum(['internal', 'external']),
  destination: z.enum(POST_EVENT_DESTINATIONS),
  notes: z.string().max(500).optional(),
}).strict();

// ─── Textos ─────────────────────────────────────────────────────────────

export function totalExhibitionAnimals(exhibition) {
  return (exhibition?.pet_ids?.length || 0) + (exhibition?.external_pets?.length || 0);
}

const pad = (n) => String(n).padStart(2, '0');

/** 'DD/MM/AAAA HH:mm' */
export function formatExhibitionDateTime(iso) {
  const d = new Date(iso || NaN);
  if (Number.isNaN(d.getTime())) return '—';
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
