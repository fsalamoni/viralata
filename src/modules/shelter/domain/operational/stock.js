/**
 * Estoque do abrigo: ração, remédio, limpeza. Puro, sem I/O.
 *
 * Portado de pickleball (arenas/domain/inventory.js), com três diferenças:
 *   - quantidade aceita fração (ração em kg, remédio em ml);
 *   - a validade é do LOTE, não do produto: doações chegam com datas diferentes;
 *   - o saldo por lote fica no item, então a tela não relê todo o histórico.
 */
import { z } from 'zod';
import { formatDay } from './routines';

export const STOCK_CATEGORIES = Object.freeze([
  'Ração e petiscos', 'Medicamentos', 'Vacinas', 'Higiene', 'Limpeza', 'Camas e cobertores', 'Acessórios', 'Outros',
]);
export const STOCK_UNITS = Object.freeze(['un', 'kg', 'g', 'L', 'ml', 'caixa', 'saco', 'dose']);

/** `usesExpired`: a saída pode tirar de lote vencido (descarte sim, consumo não). */
export const MOVEMENT_KIND = Object.freeze({
  purchase: { label: 'Compra', direction: 'in' },
  donation: { label: 'Doação recebida', direction: 'in' },
  count_in: { label: 'Contagem: tinha mais', direction: 'in' },
  consumption: { label: 'Consumo', direction: 'out' },
  transfer: { label: 'Repasse a lar ou outro abrigo', direction: 'out' },
  loss: { label: 'Perda ou descarte', direction: 'out', usesExpired: true },
  count_out: { label: 'Contagem: tinha menos', direction: 'out', usesExpired: true },
});

export const NO_EXPIRY = 'none';
export const EXPIRY_SOON_DAYS = 30;
export const MAX_QUANTITY = 100_000;

/** Contas em milésimos, para 0,1 + 0,2 não virar 0,30000000000000004. */
const milli = (v) => Math.round((Number(v) || 0) * 1000);

export const parseQuantity = (v) => (String(v ?? '').trim() === '' ? NaN : Number(String(v).trim().replace(',', '.')));
export const formatQuantity = (n, unit = '') => `${Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${unit}`.trim();

export const stockItemSchema = z.object({
  name: z.string().trim().min(1, 'Dê um nome ao item.').max(80, 'Nome: no máximo 80 caracteres.'),
  category: z.enum(STOCK_CATEGORIES),
  unit: z.enum(STOCK_UNITS),
  min_stock: z.number({ message: 'Estoque mínimo inválido.' }).min(0, 'Estoque mínimo inválido.').max(MAX_QUANTITY),
  notes: z.string().trim().max(300, 'Observação: no máximo 300 caracteres.').default(''),
});

export const movementSchema = z.object({
  kind: z.enum(Object.keys(MOVEMENT_KIND)),
  quantity: z.number({ message: 'Informe a quantidade.' })
    .refine((n) => milli(n) > 0, 'A quantidade precisa ser maior que zero.')
    .refine((n) => n <= MAX_QUANTITY, 'Quantidade alta demais. Confira o valor.')
    .transform((n) => milli(n) / 1000),
  expiry: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Validade inválida.').default(''),
  note: z.string().trim().max(200, 'Observação: no máximo 200 caracteres.').default(''),
});

const isExpired = (key, today) => key !== NO_EXPIRY && key < today;
/** O que vence primeiro sai primeiro; sem validade fica por último. */
const byExpiry = ([a], [b]) => Number(a === NO_EXPIRY) - Number(b === NO_EXPIRY) || a.localeCompare(b);

/**
 * Saldo por lote depois do movimento. Lança erro quando não há o bastante:
 * estoque negativo esconde lançamento esquecido.
 */
export function applyMovement(lots = {}, movement, today) {
  const rule = MOVEMENT_KIND[movement.kind];
  const next = Object.fromEntries(Object.entries(lots).map(([k, v]) => [k, milli(v)]));
  let left = milli(movement.quantity);

  if (rule.direction === 'in') {
    const key = movement.expiry || NO_EXPIRY;
    next[key] = (next[key] || 0) + left;
  } else {
    const usable = Object.entries(next).filter(([k]) => rule.usesExpired || !isExpired(k, today)).sort(byExpiry);
    const available = usable.reduce((s, [, q]) => s + q, 0);
    if (available < left) {
      const expired = !rule.usesExpired && Object.keys(next).some((k) => isExpired(k, today) && next[k] > 0);
      throw new Error(`Só há ${formatQuantity(available / 1000)} disponível.${expired ? ' O restante está vencido: registre como perda ou descarte.' : ''}`);
    }
    for (const [key, quantity] of usable) {
      const take = Math.min(quantity, left);
      next[key] -= take;
      left -= take;
    }
  }
  return Object.fromEntries(Object.entries(next).filter(([, q]) => q > 0).map(([k, q]) => [k, q / 1000]));
}

/**
 * Situação do item. "new" é cadastrado sem nenhuma entrada: não é falta, ou
 * cadastrar a lista de itens encheria a tela de alertas falsos.
 */
export function stockPosition(item, today) {
  const lots = Object.entries(item?.lots || {}).sort(byExpiry);
  const sum = (list) => list.reduce((s, [, q]) => s + milli(q), 0) / 1000;
  const expired = sum(lots.filter(([k]) => isExpired(k, today)));
  const usable = sum(lots.filter(([k]) => !isExpired(k, today)));
  const nextExpiry = lots.find(([k]) => k !== NO_EXPIRY && !isExpired(k, today))?.[0] || null;
  const days = nextExpiry ? Math.round((Date.parse(nextExpiry) - Date.parse(today)) / 86_400_000) : null;

  let situation = 'ok';
  if (!item?.last_movement_id) situation = 'new';
  else if (usable <= 0) situation = 'out';
  else if (item.min_stock > 0 && usable <= item.min_stock) situation = 'low';

  const expiringSoon = days !== null && days <= EXPIRY_SOON_DAYS;
  return {
    usable,
    expired,
    nextExpiry,
    expiringSoon,
    situation,
    alert: situation === 'out' || situation === 'low' || expired > 0 || expiringSoon,
  };
}

/** Avisos em palavras, na ordem do que é mais grave. */
export function stockAlerts(position, unit) {
  const out = [];
  if (position.expired > 0) out.push({ tone: 'danger', text: `${formatQuantity(position.expired, unit)} vencido` });
  if (position.situation === 'out') out.push({ tone: 'danger', text: 'Acabou' });
  if (position.situation === 'low') out.push({ tone: 'warn', text: 'Abaixo do mínimo' });
  if (position.expiringSoon) out.push({ tone: 'warn', text: `Vence em ${formatDay(position.nextExpiry)}` });
  return out;
}
