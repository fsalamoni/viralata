import { describe, it, expect } from 'vitest';
import {
  amountOf, godparentSchema, godparentState, godparentTotals, monthLabel, sortGodparents,
} from './godparents';

const TODAY = '2027-01-12';
const base = {
  name: 'Bia', status: 'active', started_on: '2026-11-03', pay_day: 10, amount_cents: 3000, declared: {}, confirmed: {},
};

describe('padrinhos', () => {
  it('meses em aberto atravessam o ano, sem cron', () => {
    const s = godparentState({ ...base, confirmed: { '2026-12': { amount_cents: 3000 } } }, TODAY);
    expect(s).toMatchObject({ open: ['2026-11', '2027-01'], late: ['2026-11', '2027-01'], situation: 'late' });
  });

  it('antes do dia combinado não é atraso', () => {
    const person = { ...base, started_on: '2027-01-02', pay_day: 15 };
    expect(godparentState(person, TODAY)).toMatchObject({ late: [], situation: 'due' });
    expect(godparentState({ ...person, pay_day: 10 }, '2027-01-10').situation).toBe('due');
  });

  it('quem entra depois do dia combinado não nasce em atraso', () => {
    expect(godparentState({ ...base, started_on: '2027-01-11' }, TODAY)).toMatchObject({ open: ['2027-01'], late: [], situation: 'due' });
  });

  it('informado espera conferência; confirmado fecha o mês; encerrado não deve nada', () => {
    const person = { ...base, started_on: '2027-01-02' };
    expect(godparentState({ ...person, declared: { '2027-01': 1 } }, TODAY)).toMatchObject({ situation: 'declared', late: [] });
    expect(godparentState({ ...person, confirmed: { '2027-01': {} } }, TODAY)).toMatchObject({ open: [], situation: 'ok' });
    expect(godparentState({ ...base, status: 'ended' }, TODAY)).toMatchObject({ open: [], situation: 'ended' });
  });

  it('mês informado continua à vista depois de encerrar, com o valor pago', () => {
    const person = { ...base, status: 'ended', amount_cents: 9000, declared: { '2026-12': { at_ms: 1, amount_cents: 3000 }, x: 1 } };
    expect(godparentState(person, TODAY)).toMatchObject({ open: ['2026-12'], declared: ['2026-12'], late: [], situation: 'declared' });
    expect(amountOf(person, '2026-12')).toBe(3000);
    expect(amountOf(person, '2027-01')).toBe(9000);
  });

  it('totais do mês e ordem de quem precisa de ação', () => {
    const paid = { ...base, name: 'Ana', started_on: '2027-01-02', confirmed: { '2027-01': { amount_cents: 2500 } } };
    const said = { ...base, name: 'Zeca', declared: { '2027-01': 1 } };
    expect(godparentTotals([base, paid, { ...paid, status: 'ended' }], TODAY)).toEqual({ active: 2, promised: 6000, received: 5000 });
    expect(sortGodparents([paid, base, said], TODAY).map((r) => r.person.name)).toEqual(['Zeca', 'Bia', 'Ana']);
  });

  it('valida valor e dia; mês sai por extenso', () => {
    const input = { name: 'Bia', amount_cents: 3000, pay_day: 10 };
    expect(godparentSchema.safeParse(input).success).toBe(true);
    expect(godparentSchema.safeParse({ ...input, amount_cents: 100 }).success).toBe(false);
    expect(godparentSchema.safeParse({ ...input, pay_day: 31 }).success).toBe(false);
    expect(monthLabel('2027-01')).toBe('janeiro de 2027');
  });
});
