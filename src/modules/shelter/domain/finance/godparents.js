/**
 * Padrinhos do abrigo: contribuição mensal combinada, paga por PIX direto na
 * chave do abrigo. Puro, sem I/O e sem cobrança automática.
 *
 * Portado de pickleball (clubs/domain/association.js e federations/domain/
 * charges.js). Lá um cron cria uma cobrança por mês; aqui os meses em aberto
 * saem da conta entre o mês de início e hoje, então nada precisa "virar o mês".
 */
import { z } from 'zod';

export const PAY_DAYS = Object.freeze([5, 10, 15, 20, 25]);
export const DEFAULT_AMOUNTS = Object.freeze([2000, 3000, 5000, 10000]);

const cents = z.number({ message: 'Informe o valor por mês.' }).int('Valor inválido.')
  .min(500, 'O valor mínimo é R$ 5,00 por mês.').max(10_000_000, 'Valor alto demais. Confira.');
const text = (max, label) => z.string().trim().max(max, `${label}: no máximo ${max} caracteres.`).default('');

export const godparentSchema = z.object({
  name: z.string({ message: 'Informe o nome.' }).trim().min(2, 'Informe o nome.').max(80, 'Nome: no máximo 80 caracteres.'),
  phone: text(30, 'Telefone'),
  amount_cents: cents,
  pay_day: z.number().int().refine((d) => PAY_DAYS.includes(d), 'Escolha o dia do mês.'),
  pet_id: z.string().max(128).nullable().default(null),
  pet_name: text(80, 'Pet'),
});

export const settingsSchema = z.object({
  open: z.boolean(),
  pix_key: z.string().trim().min(5, 'Informe a chave PIX do abrigo.').max(140, 'Chave PIX: no máximo 140 caracteres.'),
  receiver_name: z.string().trim().min(2, 'Informe quem aparece no PIX.').max(60, 'Nome de quem recebe: no máximo 60 caracteres.'),
  message: text(300, 'Mensagem'),
});

/** 'AAAA-MM' de uma data 'AAAA-MM-DD'. */
export const monthOf = (iso) => iso.slice(0, 7);

export function monthLabel(month) {
  return new Date(`${month}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

function monthsBetween(from, to) {
  const out = [];
  let [y, m] = from.split('-').map(Number);
  for (let key = from; key <= to; key = `${y}-${String(m).padStart(2, '0')}`) {
    out.push(key);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

/**
 * Valor do mês: o que a pessoa disse que pagou; sem aviso, o combinado de hoje.
 * Mudar o combinado depois de pagar não muda o que já foi pago.
 */
export function amountOf(person, month) {
  const said = person.declared?.[month]?.amount_cents;
  return Number.isInteger(said) && said > 0 ? said : person.amount_cents;
}

/**
 * `declared`: a pessoa disse que pagou e falta o abrigo conferir. Continua
 * valendo depois de encerrar ou retomar: o dinheiro pode ter entrado.
 * `open`: meses sem confirmação, do mais antigo para o atual.
 */
export function godparentState(person, today) {
  const active = person?.status === 'active';
  const pending = (m) => !person.confirmed?.[m];
  const declared = Object.keys(person?.declared || {})
    .filter((m) => /^\d{4}-\d{2}$/.test(m) && m <= monthOf(today) && pending(m)).sort();
  const waiting = active
    ? monthsBetween(monthOf(person.started_on), monthOf(today)).filter((m) => pending(m) && !declared.includes(m))
    : [];
  const open = [...declared, ...waiting].sort();
  const dueOn = (m) => `${m}-${String(person.pay_day).padStart(2, '0')}`;
  // Quem entrou depois do dia combinado não nasce em atraso.
  const late = waiting.filter((m) => dueOn(m) < today && dueOn(m) >= person.started_on);
  let situation = 'ok';
  if (declared.length) situation = 'declared';
  else if (!active) situation = 'ended';
  else if (late.length) situation = 'late';
  else if (waiting.length) situation = 'due';
  return { active, open, declared, waiting, late, situation };
}

const ORDER = ['declared', 'late', 'due', 'ok', 'ended'];

/** Quem precisa de ação primeiro; depois por nome. */
export function sortGodparents(people, today) {
  return people
    .map((person) => ({ person, state: godparentState(person, today) }))
    .sort((a, b) => ORDER.indexOf(a.state.situation) - ORDER.indexOf(b.state.situation)
      || a.person.name.localeCompare(b.person.name, 'pt-BR'));
}

export function godparentTotals(people, today) {
  const month = monthOf(today);
  const sum = (list) => list.reduce((s, n) => s + n, 0);
  return {
    active: people.filter((p) => p.status === 'active').length,
    promised: sum(people.filter((p) => p.status === 'active').map((p) => p.amount_cents)),
    // Encerrados contam: o dinheiro do mês entrou.
    received: sum(people.map((p) => p.confirmed?.[month]?.amount_cents || 0)),
  };
}

export const reminderText = (person, month, clubName) => (
  `Olá, ${person.name.split(' ')[0]}! Lembrete da sua contribuição de ${monthLabel(month)} como padrinho ou madrinha de ${person.pet_name || clubName}. Se já pagou, desconsidere. Obrigado!`
);
