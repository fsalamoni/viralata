import { describe, it, expect, vi, beforeEach } from 'vitest';

const store = vi.hoisted(() => ({ writes: [], item: null }));

vi.mock('@/core/config/firebase', () => ({ db: {} }));
vi.mock('@/core/services/auditService', () => ({ createAuditLog: vi.fn(async () => ({})) }));
vi.mock('firebase/firestore', () => {
  const write = (ref, data, options) => { store.writes.push({ path: ref.path, data, options }); };
  return {
    collection: (_, ...p) => ({ path: p.join('/') }),
    doc: (base, id = 'novo') => ({ path: `${base.path}/${id}`, id }),
    deleteField: () => 'APAGAR',
    setDoc: async (...a) => write(...a),
    updateDoc: async (...a) => write(...a),
    runTransaction: async (_, fn) => fn({
      get: async () => ({ exists: () => !!store.item, data: () => store.item }),
      update: write,
      set: write,
    }),
  };
});

const service = await import('./shelterOperationsService');
const user = { uid: 'u1', displayName: 'Ana' };

beforeEach(() => { store.writes = []; store.item = { lots: { none: 5 } }; });

describe('shelterOperationsService', () => {
  it('marcar grava só aquele item, no registro do dia', async () => {
    const routine = { id: 'r1', title: 'Abertura', items: [{ id: 'a' }, { id: 'b' }] };
    await service.markRoutineItem('c1', routine, 'a', { date: '2026-12-31', done: true }, user);
    await service.markRoutineItem('c1', routine, 'a', { date: '2026-12-31', done: false }, user);
    const [on, off] = store.writes;
    expect(on.path).toBe('clubs/c1/routine_runs/r1_2026-12-31');
    expect(on.options).toEqual({ merge: true });
    expect(on.data).toMatchObject({ total: 2, updated_by: 'u1', done: { a: { by: 'u1', by_name: 'Ana' } } });
    expect(off.data.done).toEqual({ a: 'APAGAR' });
  });

  it('saída atualiza o saldo e aponta para o movimento gravado', async () => {
    await service.registerMovement('c1', { id: 'i1' }, { kind: 'consumption', quantity: 2 }, user);
    const [item, movement] = store.writes;
    expect(item.data).toMatchObject({ lots: { none: 3 }, last_movement_id: 'novo' });
    expect(movement.path).toBe('clubs/c1/stock_items/i1/movements/novo');
  });

  it('saída maior que o saldo não grava nada', async () => {
    await expect(service.registerMovement('c1', { id: 'i1' }, { kind: 'consumption', quantity: 9 }, user)).rejects.toThrow(/Só há 5/);
    expect(store.writes).toEqual([]);
  });

  it('erro de validação chega em português', async () => {
    await expect(service.saveRoutine('c1', null, { title: '', kind: 'opening', items: ['x'] }, user)).rejects.toThrow('Dê um nome à rotina.');
    await expect(service.registerMovement('c1', { id: 'i1' }, { kind: 'donation', quantity: NaN }, user)).rejects.toThrow('Informe a quantidade.');
  });
});
