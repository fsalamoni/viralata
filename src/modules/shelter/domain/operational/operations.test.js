import { describe, it, expect } from 'vitest';
import {
  addDays, buildRoutineItems, isAreaClosed, maintenanceSchema, routineHistory, routineState,
} from './routines';
import { applyMovement, movementSchema, parseQuantity, stockAlerts, stockPosition } from './stock';

const TODAY = '2026-12-31';
const routine = { id: 'r1', items: [{ id: 'a', title: 'Água' }, { id: 'b', title: 'Ração' }] };

describe('rotina', () => {
  it('sem registro do dia, começa em branco', () => {
    expect(routineState(routine, undefined)).toMatchObject({ done: 0, total: 2, complete: false });
  });

  it('conta só itens que ainda existem na rotina', () => {
    const run = { done: { a: { by: 'u' }, apagado: { by: 'u' } } };
    expect(routineState(routine, run)).toMatchObject({ done: 1, complete: false });
  });

  it('editar a rotina mantém o id dos itens que não mudaram', () => {
    const items = buildRoutineItems(['Ração', 'Remédio', 'Ração'], routine.items);
    expect(items[0].id).toBe('b');
    expect(new Set(items.map((i) => i.id)).size).toBe(3);
  });

  it('histórico não inclui hoje e vem do mais novo', () => {
    const runs = ['2026-12-29', '2026-12-31', '2026-12-30'].map((date) => ({ routine_id: 'r1', date, total: 1, done: { a: {} } }));
    expect(routineHistory('r1', runs, TODAY).map((h) => h.date)).toEqual(['2026-12-30', '2026-12-29']);
  });

  it('soma dias atravessando mês e ano', () => {
    expect(addDays('2027-01-02', -7)).toBe('2026-12-26');
  });
});

describe('manutenção', () => {
  const base = { title: 'Portão', area: 'Canil 3', closes_area: true, starts_on: TODAY };

  it('interditar exige local e data', () => {
    expect(maintenanceSchema.safeParse({ ...base, area: '' }).success).toBe(false);
    expect(maintenanceSchema.safeParse({ ...base, starts_on: '' }).success).toBe(false);
    expect(maintenanceSchema.safeParse({ ...base, ends_on: '2026-12-30' }).success).toBe(false);
    expect(maintenanceSchema.safeParse({ title: 'Comprar lâmpada' }).success).toBe(true);
  });

  it('sem data final, fica interditado até concluir', () => {
    const order = { ...base, status: 'pending', ends_on: '' };
    expect(isAreaClosed(order, '2027-03-01')).toBe(true);
    expect(isAreaClosed({ ...order, status: 'done' }, TODAY)).toBe(false);
    expect(isAreaClosed({ ...order, ends_on: TODAY }, '2027-01-01')).toBe(false);
  });
});

describe('estoque', () => {
  const lots = { none: 5, '2026-12-01': 1, '2027-02-01': 2, '2027-01-10': 3 };
  const out = (kind, quantity) => applyMovement(lots, { kind, quantity }, TODAY);

  it('sai primeiro o que vence primeiro, sem tocar no vencido', () => {
    expect(out('consumption', 4)).toEqual({ none: 5, '2026-12-01': 1, '2027-02-01': 1 });
  });

  it('descarte começa pelo vencido', () => {
    expect(out('loss', 1)).toEqual({ none: 5, '2027-02-01': 2, '2027-01-10': 3 });
  });

  it('não deixa consumir mais do que há, e avisa do vencido', () => {
    expect(() => out('consumption', 11)).toThrow(/Só há 10 disponível.*vencido/);
    expect(() => out('loss', 12)).toThrow(/Só há 11/);
  });

  it('frações não acumulam erro', () => {
    let state = {};
    for (let i = 0; i < 3; i += 1) state = applyMovement(state, { kind: 'donation', quantity: 0.1 }, TODAY);
    expect(state).toEqual({ none: 0.3 });
    expect(applyMovement(state, { kind: 'consumption', quantity: 0.3 }, TODAY)).toEqual({});
  });

  it('quantidade em pt-BR, vazia, zero e negativa', () => {
    expect(parseQuantity('2,5')).toBe(2.5);
    for (const v of ['', '0', '-1', 'abc', '0,0001']) {
      expect(movementSchema.safeParse({ kind: 'donation', quantity: parseQuantity(v) }).success).toBe(false);
    }
  });

  it('item recém-cadastrado não vira alerta; acabado, baixo e a vencer viram', () => {
    expect(stockPosition({ lots: {}, min_stock: 5 }, TODAY)).toMatchObject({ situation: 'new', alert: false });
    const moved = (l, min_stock = 0) => stockPosition({ lots: l, min_stock, last_movement_id: 'm' }, TODAY);
    expect(moved({}).situation).toBe('out');
    expect(moved({ none: 5 }, 5).situation).toBe('low');
    expect(moved({ none: 1 })).toMatchObject({ situation: 'ok', alert: false });
    expect(moved({ '2027-01-10': 3 })).toMatchObject({ expiringSoon: true, alert: true });
    expect(stockAlerts(moved({ '2026-12-30': 3 }), 'kg').map((a) => a.text)).toEqual(['3 kg vencido', 'Acabou']);
    expect(moved({ [TODAY]: 3 }).usable).toBe(3); // vence hoje: ainda serve
  });
});
