/**
 * Ouvidoria do abrigo (SHELTER_OMBUD_V1), adaptada da ouvidoria das federações
 * do pickleball (`federations/domain/discipline.js`).
 *
 * O id do documento é o protocolo: sorteado no aparelho de quem envia e a única
 * chave para acompanhar. O registro não guarda conta nenhuma; identificar-se é
 * preencher nome e contato à mão.
 */
import { z } from 'zod';

export const OMBUD_KINDS = Object.freeze([
  ['complaint', 'Reclamação'],
  ['report', 'Denúncia'],
  ['suggestion', 'Sugestão'],
  ['praise', 'Elogio'],
]);
export const OMBUD_KIND_LABELS = Object.freeze(Object.fromEntries(OMBUD_KINDS));

export const OMBUD_STATUS_LABELS = Object.freeze({
  new: 'Recebida', analyzing: 'Em análise', closed: 'Respondida',
});

const text = (max) => z.string().trim().max(max, `Use até ${max} letras.`);

export const ombudSchema = z.object({
  kind: z.enum(Object.keys(OMBUD_KIND_LABELS)),
  body: text(2000).min(20, 'Conte um pouco mais: pelo menos 20 letras.'),
  contact_name: text(80).default(''),
  contact: text(120).default(''),
});

export const replySchema = text(2000).min(5, 'Escreva a resposta.');

// 32 símbolos, sem 0/O e 1/I: 16 deles dão 80 bits, impossível de adivinhar.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function newProtocolId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => ALPHABET[b % 32]).join('');
}

export const formatProtocol = (id) => String(id || '').replace(/(.{4})(?=.)/g, '$1-');

/** Protocolo digitado ou colado → id; vazio quando não tem o formato. */
export function parseProtocol(raw) {
  const id = String(raw || '').toUpperCase().replace(/[\s-]/g, '');
  return /^[A-HJ-NP-Z2-9]{16}$/.test(id) ? id : '';
}

/** Abertas primeiro, da mais antiga para a mais nova; respondidas no fim, recentes antes. */
export function sortOmbud(list = []) {
  const closed = (r) => r.status === 'closed';
  return [...list].sort((a, b) => closed(a) - closed(b)
    || (closed(a) ? b.created_at_ms - a.created_at_ms : a.created_at_ms - b.created_at_ms));
}
