/**
 * Certidões e licenças do abrigo com vencimento (flag SHELTER_CERTIFICATES_V1).
 * Portado do cofre de certidões das federações do pickleball.
 *
 * A ATUAL de cada tipo é a de validade mais longa; as outras viram histórico.
 * Os tipos são gravados no banco e conferidos em firestore.rules: não renomear.
 */
import { z } from 'zod';
import { formatDay } from '../operational/routines';

export const CERT_KIND_LABEL = Object.freeze({
  cnd_federal: 'CND federal (Receita e PGFN)',
  fgts: 'Regularidade do FGTS (CRF)',
  cndt: 'Débitos trabalhistas (CNDT)',
  state: 'Certidão estadual',
  municipal: 'Certidão municipal',
  crmv: 'Registro no CRMV',
  sanitary: 'Licença sanitária',
  permit: 'Alvará de funcionamento',
  board: 'Mandato da diretoria (ata)',
  other: 'Outro documento',
});
/** As que editais e convênios costumam pedir: a tela mostra quais faltam. */
export const CERT_CORE = Object.freeze(['cnd_federal', 'fgts', 'cndt', 'state', 'municipal']);
export const CERT_WARN_DAYS = 30;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const text = (max, label) => z.string().trim().max(max, `${label}: no máximo ${max} caracteres.`).default('');

export const certificateSchema = z.object({
  kind: z.enum(Object.keys(CERT_KIND_LABEL), { message: 'Escolha o tipo.' }),
  label: text(80, 'Nome'),
  number: text(60, 'Número'),
  issued_at: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Data de emissão inválida.').default(''),
  valid_until: z.string().regex(ISO, 'Informe até quando vale.'),
  note: text(500, 'Observação'),
})
  .refine((c) => c.kind !== 'other' || c.label.length >= 3, { message: 'Diga qual é o documento.' })
  .refine((c) => !c.issued_at || c.valid_until >= c.issued_at, { message: 'A validade vem depois da emissão.' })
  .transform((c) => ({ ...c, label: c.kind === 'other' ? c.label : '' }));

export const certificateName = (c) => (c?.kind === 'other' ? c.label : CERT_KIND_LABEL[c?.kind]) || 'Documento';

/** "Outro" se distingue pelo nome. */
const slot = (c) => (c.kind === 'other' ? `other:${c.label.trim().toLowerCase()}` : c.kind);
const newer = (a, b) => a.valid_until > b.valid_until
  || (a.valid_until === b.valid_until && (a.created_at_ms || 0) > (b.created_at_ms || 0));

/** `valid`, `expiring` (até 30 dias) ou `expired`. No último dia ainda vale. */
export function certificateState(cert, today) {
  const daysLeft = Math.round((Date.parse(cert.valid_until) - Date.parse(today)) / 86_400_000);
  let state = 'valid';
  if (!(daysLeft >= 0)) state = 'expired';
  else if (daysLeft <= CERT_WARN_DAYS) state = 'expiring';
  return { state, daysLeft };
}

/** Texto do prazo, para a lista. */
export function dueText(cert, today) {
  const { daysLeft } = certificateState(cert, today);
  const day = formatDay(cert.valid_until);
  if (daysLeft < 0) return `Venceu em ${day}`;
  if (daysLeft === 0) return 'Vence hoje';
  if (daysLeft === 1) return 'Vence amanhã';
  return daysLeft <= CERT_WARN_DAYS ? `Vence em ${daysLeft} dias (${day})` : `Vale até ${day}`;
}

export function certificatesSummary(certs, today) {
  const best = new Map();
  certs.forEach((c) => {
    const current = best.get(slot(c));
    if (!current || newer(c, current)) best.set(slot(c), c);
  });
  const current = [...best.values()]
    .map((c) => ({ ...c, state: certificateState(c, today).state }))
    .sort((a, b) => a.valid_until.localeCompare(b.valid_until));
  const ids = new Set(current.map((c) => c.id));
  return {
    current,
    history: certs.filter((c) => !ids.has(c.id)).sort((a, b) => b.valid_until.localeCompare(a.valid_until)),
    missing: CERT_CORE.filter((k) => !best.has(k)),
    expired: current.filter((c) => c.state === 'expired'),
    expiring: current.filter((c) => c.state === 'expiring'),
  };
}
