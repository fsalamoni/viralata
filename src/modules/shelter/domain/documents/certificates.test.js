import { describe, expect, it } from 'vitest';
import {
  certificateSchema, certificateState, certificatesSummary, dueText,
} from './certificates';

const TODAY = '2026-12-31';
const cert = (id, kind, valid_until, extra) => ({ id, kind, label: '', valid_until, ...extra });

describe('certidões', () => {
  it('vale no último dia, avisa nos 30 anteriores e vence no dia seguinte', () => {
    const state = (d) => certificateState({ valid_until: d }, TODAY).state;
    expect(state('2026-12-30')).toBe('expired');
    expect(state('2026-12-31')).toBe('expiring');
    expect(state('2027-01-30')).toBe('expiring');
    expect(state('2027-01-31')).toBe('valid');
    expect(state('')).toBe('expired');
    expect(dueText({ valid_until: '2027-01-01' }, TODAY)).toBe('Vence amanhã');
    expect(dueText({ valid_until: '2027-01-10' }, TODAY)).toBe('Vence em 10 dias (10/01/2027)');
  });

  it('a renovada substitui a vencida, que vira histórico e não incomoda mais', () => {
    const s = certificatesSummary([
      cert('old', 'fgts', '2026-12-01'),
      cert('new', 'fgts', '2027-06-01'),
      cert('a', 'other', '2026-01-01', { label: 'Seguro' }),
      cert('b', 'other', '2027-01-05', { label: 'Contrato' }),
      cert('c', 'other', '2025-01-01', { label: 'seguro ' }),
    ], TODAY);
    expect(s.current.map((c) => c.id)).toEqual(['a', 'b', 'new']);
    expect(s.history.map((c) => c.id)).toEqual(['old', 'c']);
    expect(s.expired.map((c) => c.id)).toEqual(['a']);
    expect(s.expiring.map((c) => c.id)).toEqual(['b']);
    expect(s.missing).toEqual(['cnd_federal', 'cndt', 'state', 'municipal']);
  });

  it('só tipo e validade são obrigatórios; recusa data trocada e "outro" sem nome', () => {
    const parse = (c) => certificateSchema.safeParse(c);
    const message = (c) => parse(c).error.issues[0].message;
    expect(parse({ kind: 'fgts', valid_until: '2027-01-01', label: 'x' }).data.label).toBe('');
    expect(message({ kind: 'fgts', valid_until: '' })).toBe('Informe até quando vale.');
    expect(message({ kind: 'other', valid_until: '2027-01-01' })).toBe('Diga qual é o documento.');
    expect(message({ kind: 'fgts', issued_at: '2027-02-01', valid_until: '2027-01-01' })).toBe('A validade vem depois da emissão.');
  });
});
