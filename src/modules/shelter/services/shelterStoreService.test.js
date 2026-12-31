import { describe, it, expect, vi, beforeEach } from 'vitest';

const store = vi.hoisted(() => ({ writes: [], docs: {}, notices: [] }));

vi.mock('@/core/config/firebase', () => ({ db: {} }));
vi.mock('@/core/services/auditService', () => ({ createAuditLog: vi.fn(async () => ({})) }));
vi.mock('@/core/services/notificationService', () => ({
  createNotification: async (n) => { store.notices.push(n); },
  notifyUsers: async (ids, n) => { store.notices.push({ ids, ...n }); },
}));
vi.mock('@/modules/organizations/services/clubService', () => ({ getClub: vi.fn() }));
vi.mock('@/modules/organizations/services/clubStaffService', () => ({ listClubStaffIds: async () => ['dona'] }));
vi.mock('firebase/firestore', () => {
  const write = (ref, data) => { store.writes.push({ path: ref.path, data }); };
  const read = async (ref) => ({ id: ref.id, exists: () => ref.path in store.docs, data: () => store.docs[ref.path] });
  return {
    collection: (_, ...p) => ({ path: p.join('/') }),
    collectionGroup: vi.fn(), query: vi.fn(), where: vi.fn(), orderBy: vi.fn(), limit: vi.fn(), getDocs: vi.fn(), deleteDoc: vi.fn(),
    doc: (base, ...p) => {
      const path = base.path ? [base.path, ...(p.length ? p : ['novo'])].join('/') : p.join('/');
      return { path, id: path.split('/').pop() };
    },
    deleteField: () => 'APAGAR',
    serverTimestamp: () => 'AGORA',
    getDoc: read,
    setDoc: async (...a) => write(...a),
    updateDoc: async (...a) => write(...a),
    addDoc: async (col, data) => { write(col, data); return { id: 'novo' }; },
    writeBatch: () => ({ set: write, update: write, delete: vi.fn(), commit: async () => {} }),
    runTransaction: async (_, fn) => fn({ get: read, update: write }),
  };
});

const service = await import('./shelterStoreService');
const dona = { uid: 'dona', name: 'Dona' };
const ana = { uid: 'ana', name: 'Ana' };
const PRODUCT = 'clubs/c1/store_products/p1';
const ORDER = 'clubs/c1/store_orders/o1';
const item = { product_id: 'p1', name: 'Camiseta', price_cents: 4500, qty: 2 };
const written = (path) => store.writes.find((w) => w.path === path)?.data;

beforeEach(() => {
  store.writes = []; store.notices = [];
  store.docs = {
    [PRODUCT]: { name: 'Camiseta', status: 'active', price_cents: 4500, track_stock: true, stock_quantity: 5 },
    [ORDER]: { status: 'pending', items: [item], total_cents: 9000, buyer_uid: 'ana', shelter_name: 'Abrigo Sol', delivery_method: 'shipping' },
  };
});

describe('produto', () => {
  it('campo esvaziado sai do documento, e o custo só vai para o privado', async () => {
    await service.updateProduct('c1', 'p1', dona, { name: 'Camiseta', price_cents: 4500, shipping_cost_cents: undefined, cost_cents: 2000 });
    expect(written(PRODUCT)).toMatchObject({ price_cents: 4500, shipping_cost_cents: 'APAGAR' });
    expect(written(PRODUCT)).not.toHaveProperty('cost_cents');
    expect(written(`${PRODUCT}/private/main`)).toMatchObject({ cost_cents: 2000 });
  });

  it('erro chega em português, sem JSON', async () => {
    await expect(service.createProduct('c1', dona, { name: 'Camiseta', price_cents: 0 })).rejects.toThrow('Informe o preço');
  });
});

describe('pedido', () => {
  const buyer = { name: 'Ana', contact: 'ana@example.org', message: '', address: 'Rua 1' };
  const line = { club_id: 'c1', club_name: 'Abrigo Sol', product_id: 'p1', name: 'Camiseta', price_cents: 4500, qty: 2, track_stock: true, stock_quantity: 5, delivery_methods: ['shipping'], shipping_cost_cents: 1500 };

  it('soma o frete e nasce esperando o abrigo', async () => {
    store.docs[PRODUCT] = { ...store.docs[PRODUCT], delivery_methods: ['shipping'], shipping_cost_cents: 1500 };
    const { orders, changes } = await service.createOrdersFromCart(ana, { items: [line] }, { buyer, choices: {} });
    expect(changes).toEqual([]);
    expect(orders).toMatchObject([{ id: 'novo', club_id: 'c1' }]);
    expect(written('clubs/c1/store_orders')).toMatchObject({ status: 'pending', total_cents: 10_500, shipping_cents: 1500, buyer_uid: 'ana', product_ids: ['p1'] });
  });

  it('se o preço mudou, não envia: devolve o que mudou', async () => {
    store.docs[PRODUCT].price_cents = 5000;
    const { orders, changes } = await service.createOrdersFromCart(ana, { items: [line] }, { buyer, choices: {} });
    expect(orders).toEqual([]);
    expect(changes[0]).toMatch(/agora custa .*50,00/);
    expect(store.writes).toEqual([]);
  });

  it('confirmar informa o frete, tira do estoque e avisa quem comprou', async () => {
    await service.setOrderStatus('c1', 'o1', dona, 'confirmed', 1850);
    expect(written(PRODUCT)).toEqual({ stock_quantity: 3 });
    expect(written(ORDER)).toMatchObject({ status: 'confirmed', shipping_cents: 1850, total_cents: 10_850, stock_applied: true });
    expect(store.notices).toMatchObject([{ userId: 'ana', title: 'Pedido confirmado' }]);
  });

  it('cancelar depois de confirmado devolve ao estoque', async () => {
    store.docs[ORDER] = { ...store.docs[ORDER], status: 'confirmed', stock_applied: true };
    await service.setOrderStatus('c1', 'o1', dona, 'cancelled');
    expect(written(PRODUCT)).toEqual({ stock_quantity: 7 });
    expect(written(ORDER)).toMatchObject({ status: 'cancelled', stock_applied: false });
  });

  it('avaliação leva o pedido e fica uma por pessoa', async () => {
    await service.saveReview('c1', 'p1', 'o1', ana, { rating: 5, comment: '' });
    expect(written(`${PRODUCT}/reviews/ana`)).toMatchObject({ rating: 5, order_id: 'o1', author_uid: 'ana' });
    await expect(service.saveReview('c1', 'p1', 'o1', ana, { rating: 0 })).rejects.toThrow('Escolha de 1 a 5 estrelas');
  });
});
