/**
 * Patrimônio do abrigo e empréstimo a lares temporários. Puro, sem I/O.
 *
 * Portado de pickleball (federations/domain/management.js). Diferenças: aqui se
 * empresta também a pessoas (o lar temporário leva caixa, gaiola, comedouro) e
 * a devolução pode ficar sem data, porque acompanha o acolhimento.
 */
import { z } from 'zod';
import { plural } from '@/core/utils/plural';

export const ASSET_CATEGORIES = Object.freeze([
  'Caixas de transporte', 'Gaiolas e cercados', 'Camas e casinhas', 'Equipamento veterinário',
  'Eletrônicos', 'Móveis', 'Veículos', 'Outros',
]);
export const ASSET_CONDITION_LABEL = Object.freeze({
  new: 'Novo', good: 'Bom', fair: 'Regular', damaged: 'Danificado',
});
export const RETURNED_LOANS_KEPT = 30;

const text = (max, label) => z.string().trim().max(max, `${label}: no máximo ${max} caracteres.`).default('');
const quantity = z.number({ message: 'Informe a quantidade.' })
  .int('A quantidade precisa ser um número inteiro.')
  .min(1, 'A quantidade mínima é 1.')
  .max(1000, 'A quantidade máxima é 1000.');

export const assetSchema = z.object({
  name: z.string().trim().min(2, 'Dê um nome ao bem.').max(80, 'Nome: no máximo 80 caracteres.'),
  category: z.enum(ASSET_CATEGORIES),
  quantity,
  condition: z.enum(Object.keys(ASSET_CONDITION_LABEL)),
  code: text(30, 'Número de patrimônio'),
  location: text(80, 'Onde fica'),
  value_cents: z.number({ message: 'Valor inválido.' }).int('Valor inválido.').min(0, 'Valor inválido.').max(1_000_000_000, 'Valor alto demais. Confira.'),
  notes: text(300, 'Observação'),
});

const loanSchema = z.object({
  borrower_uid: z.string().max(128).nullable().default(null),
  borrower_name: z.string({ message: 'Para quem vai o empréstimo?' }).trim()
    .min(2, 'Para quem vai o empréstimo?').max(80, 'Nome: no máximo 80 caracteres.'),
  quantity,
  due_at: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Data de devolução inválida.').default(''),
  note: text(200, 'Observação'),
});

const returnSchema = z.object({
  condition: z.enum(Object.keys(ASSET_CONDITION_LABEL)),
  note: text(200, 'Observação'),
});

function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error(result.error.issues[0].message);
  return result.data;
}

/** Quanto está emprestado, quanto sobra e o que passou da data. */
export function assetState(asset, today) {
  const open = (asset?.loans || []).filter((l) => !l.returned_at);
  const lent = open.reduce((s, l) => s + l.quantity, 0);
  const retired = asset?.status === 'retired';
  return {
    open,
    lent,
    retired,
    available: retired ? 0 : Math.max(0, (asset?.quantity || 0) - lent),
    overdue: open.filter((l) => l.due_at && l.due_at < today),
  };
}

/** As funções abaixo devolvem só os campos a gravar, ou lançam o motivo em português. */
export function editAsset(asset, input) {
  const value = parse(assetSchema, input);
  const { lent } = assetState(asset, '');
  if (value.quantity < lent) throw new Error(`Há ${plural(lent, 'emprestado')}. Registre a devolução antes de diminuir a quantidade.`);
  return value;
}

export function lendAsset(asset, input, { id, today, by }) {
  const loan = parse(loanSchema, input);
  const { available, retired } = assetState(asset, today);
  if (retired) throw new Error('Este bem teve baixa e não pode ser emprestado.');
  if (loan.quantity > available) throw new Error(available ? `Só há ${plural(available, 'disponível', 'disponíveis')}.` : 'Não há nenhum disponível agora.');
  if (loan.due_at && loan.due_at < today) throw new Error('A devolução não pode ser antes de hoje.');
  return { loans: [...(asset.loans || []), { ...loan, id, out_at: today, out_by: by, returned_at: null }] };
}

/** O estado em que voltou passa a valer para o bem só quando ele é único; com várias unidades fica na devolução. */
export function returnAsset(asset, loanId, input, { today, by }) {
  const back = parse(returnSchema, input);
  const loan = (asset.loans || []).find((l) => l.id === loanId);
  if (!loan || loan.returned_at) throw new Error('Este empréstimo já foi devolvido. Atualize a página.');
  const done = { ...loan, returned_at: today, returned_by: by, return_condition: back.condition, return_note: back.note };
  const rest = asset.loans.filter((l) => l.id !== loanId);
  const returned = [done, ...rest.filter((l) => l.returned_at)].slice(0, RETURNED_LOANS_KEPT);
  return {
    loans: [...rest.filter((l) => !l.returned_at), ...returned],
    ...(asset.quantity === 1 && { condition: back.condition }),
  };
}

export function retireAsset(asset, retired) {
  if (retired && assetState(asset, '').lent > 0) throw new Error('Registre a devolução do que está emprestado antes de dar baixa.');
  return { status: retired ? 'retired' : 'active' };
}
