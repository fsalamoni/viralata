/**
 * Parceiros e patrocínios do abrigo com prazo (flag SHELTER_SPONSORS_V1).
 * Portado dos contratos e patrocinadores das federações do pickleball.
 */
import { z } from 'zod';
import { formatDay } from '../operational/routines';

export const SPONSOR_KIND_LABEL = Object.freeze({
  money: 'Patrocínio em dinheiro',
  goods: 'Ração, remédio ou material',
  service: 'Serviço ou desconto',
});
export const SPONSOR_WARN_DAYS = 30;

const day = (message) => z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, message).default('');
const text = (max, label) => z.string().trim().max(max, `${label}: no máximo ${max} caracteres.`).default('');

export const sponsorSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome do parceiro.').max(80, 'Nome com até 80 letras.'),
  kind: z.enum(Object.keys(SPONSOR_KIND_LABEL), { message: 'Escolha o tipo.' }),
  offer: z.string().trim().min(3, 'Diga o que o parceiro oferece.').max(300, 'Use até 300 letras.'),
  counterpart: text(300, 'Contrapartida'),
  contact: text(120, 'Contato'),
  starts_on: day('Data de início inválida.'),
  ends_on: day('Data de término inválida.'),
  is_public: z.boolean().default(false),
  site_url: z.string().trim().max(300, 'Endereço muito longo.')
    .transform((v) => (v && !/^[a-z]+:/i.test(v) ? `https://${v}` : v.replace(/^https:/i, 'https:')))
    .refine((v) => !v || /^https:\/\/[^\s.]+\.\S+$/i.test(v), 'O endereço do site começa com https://').default(''),
  logo_url: z.string().trim().max(1000).refine((v) => !v || /^https:\/\/\S+$/i.test(v), 'Logo inválido.').default(''),
}).refine((s) => !s.starts_on || !s.ends_on || s.ends_on >= s.starts_on, { message: 'O término vem depois do início.' });

/** `ended` (encerrada), `expired`, `expiring` (até 30 dias) ou `active`. Sem término, vale por tempo indeterminado. */
export function sponsorState(s, today) {
  if (s.ended) return 'ended';
  if (!s.ends_on) return 'active';
  const left = Math.round((Date.parse(s.ends_on) - Date.parse(today)) / 86_400_000);
  if (left < 0) return 'expired';
  return left <= SPONSOR_WARN_DAYS ? 'expiring' : 'active';
}

export function termText(s, today) {
  const state = sponsorState(s, today);
  if (state === 'ended') return 'Encerrada';
  if (!s.ends_on) return 'Sem data para terminar';
  if (state === 'expired') return `Terminou em ${formatDay(s.ends_on)}`;
  return s.ends_on === today ? 'Termina hoje' : `Vai até ${formatDay(s.ends_on)}`;
}

/** Mais um ano, contado do término; se já passou, de hoje. 29/02 vira 28/02. */
export function renewedEnd(s, today) {
  const base = s.ends_on > today ? s.ends_on : today;
  const next = `${Number(base.slice(0, 4)) + 1}${base.slice(4)}`;
  return next.endsWith('-02-29') ? next.replace(/29$/, '28') : next;
}

const ORDER = ['expired', 'expiring', 'active', 'ended'];
export function sponsorsSummary(sponsors, today) {
  const list = sponsors
    .map((s) => ({ ...s, state: sponsorState(s, today) }))
    .sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state)
      || (a.ends_on || '9').localeCompare(b.ends_on || '9') || a.name.localeCompare(b.name));
  const by = (state) => list.filter((s) => s.state === state);
  return { current: list.filter((s) => s.state !== 'ended'), ended: by('ended'), expired: by('expired'), expiring: by('expiring') };
}

/** Só isto sai do painel: o acordo e o contato ficam com a equipe. */
export const publicSponsor = (s) => ({ name: s.name, site_url: s.site_url, logo_url: s.logo_url, ends_on: s.ends_on });
