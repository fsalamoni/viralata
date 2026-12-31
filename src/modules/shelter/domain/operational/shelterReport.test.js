import { describe, expect, it } from 'vitest';
import { buildReport, reportPeriods, shelterMovements, shelterNow, toDay } from './shelterReport';

const TODAY = '2026-12-31';
const stamp = (iso) => ({ toDate: () => new Date(iso) });
const types = (movements) => movements.map((m) => `${m.day} ${m.type}`);

describe('toDay', () => {
  it('data sem hora não volta para a véspera', () => {
    expect(toDay('2026-05-10')).toBe('2026-05-10');
    expect(toDay('2026-05-10T00:00:00.000Z')).toBe('2026-05-10');
    // 1h da manhã em UTC ainda é dia 9 em São Paulo.
    expect(toDay(stamp('2026-05-10T01:00:00Z'))).toBe('2026-05-09');
    expect(toDay(undefined)).toBeNull();
  });
});

describe('shelterMovements', () => {
  it('sem data de resgate, a chegada é o dia do cadastro', () => {
    expect(types(shelterMovements([
      { id: 'a', rescue_date: '2026-01-05', created_at: stamp('2026-03-01T12:00:00Z') },
      { id: 'b', created_at: stamp('2026-03-01T12:00:00Z') },
    ]))).toEqual(['2026-01-05 arrival', '2026-03-01 arrival']);
  });

  it('adoção com histórico e com o pet marcado como adotado conta uma vez só', () => {
    const pet = { id: 'a', status: 'adopted', rescue_date: '2026-01-01', adopted_at: stamp('2026-02-03T12:00:00Z') };
    const moves = shelterMovements([pet], [{ _petId: 'a', start_date: '2026-01-31' }]);
    expect(types(moves)).toEqual(['2026-01-01 arrival', '2026-01-31 adoption']);
    expect(moves[1].days).toBe(30);
  });

  it('pet marcado como adotado sem histórico também conta', () => {
    const pet = { id: 'a', status: 'adopted', rescue_date: '2026-01-01', adopted_at: stamp('2026-01-11T12:00:00Z') };
    expect(shelterMovements([pet])[1]).toMatchObject({ type: 'adoption', day: '2026-01-11', days: 10 });
  });

  it('depois de uma volta, a nova adoção conta e o tempo recomeça', () => {
    const pet = { id: 'a', status: 'adopted', rescue_date: '2026-01-01', adopted_at: stamp('2026-06-20T12:00:00Z') };
    const moves = shelterMovements(
      [pet],
      [{ _petId: 'a', start_date: '2026-02-01', end_date: '2026-06-10' }],
      [{ _petId: 'a', devolution_date: '2026-06-10' }],
    );
    expect(types(moves)).toEqual(['2026-01-01 arrival', '2026-02-01 adoption', '2026-06-10 return', '2026-06-20 adoption']);
    expect(moves[3].days).toBe(10);
  });

  it('adoção anterior à chegada não inventa tempo negativo', () => {
    const [adoption] = shelterMovements([{ id: 'a', rescue_date: '2026-05-01' }], [{ _petId: 'a', start_date: '2026-04-01' }]);
    expect(adoption).toMatchObject({ type: 'adoption' });
    expect(adoption.days).toBeUndefined();
  });
});

describe('períodos e contagem', () => {
  const movements = shelterMovements([
    { id: 'a', rescue_date: '2024-12-31' },
    { id: 'b', rescue_date: '2026-01-01' },
    { id: 'c', rescue_date: '2026-12-31', status: 'adopted', adopted_at: stamp('2026-12-31T15:00:00Z') },
  ]);
  const periods = reportPeriods(movements, TODAY);
  const report = (key) => buildReport(movements, periods.find((p) => p.key === key));

  it('oferece os últimos 12 meses, cada ano e o total', () => {
    expect(periods.map((p) => p.key)).toEqual(['recent', '2026', '2025', '2024', 'all']);
    expect(periods[0]).toMatchObject({ from: '2026-01-01', to: TODAY });
    expect(reportPeriods([], TODAY).map((p) => p.key)).toEqual(['recent', '2026']);
    expect(reportPeriods([], '2026-03-15')[0].from).toBe('2025-04-01');
  });

  it('a soma dos meses bate com o total', () => {
    const r = report('2026');
    expect(r).toMatchObject({ arrivals: 2, adoptions: 1, returns: 0, averageDays: 0 });
    expect(r.buckets).toHaveLength(12);
    expect(r.buckets.at(-1)).toEqual({ key: '2026-12', arrivals: 1, adoptions: 1, returns: 0 });
    expect(r.buckets.reduce((sum, b) => sum + b.arrivals, 0)).toBe(r.arrivals);
  });

  it('desde o início agrupa por ano, sem pular ano vazio', () => {
    expect(report('all').buckets.map((b) => [b.key, b.arrivals])).toEqual([['2024', 1], ['2025', 0], ['2026', 2]]);
  });

  it('sem adoção no período não há tempo médio', () => {
    expect(report('2025').averageDays).toBeNull();
  });
});

it('shelterNow deixa de fora quem já foi adotado', () => {
  const now = shelterNow([
    { id: 'a', species: 'dog', neutered: true, current_location: 'foster' },
    { id: 'b', species: 'cat' },
    { id: 'c', species: 'dog', status: 'adopted', neutered: true },
  ]);
  expect(now).toMatchObject({ total: 2, neutered: 1, bySpecies: { dog: 1, cat: 1 }, byLocation: { foster: 1, unknown: 1 }, averageStay: null, longest: null });
});
