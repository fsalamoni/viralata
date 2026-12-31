import { expect, it, vi } from 'vitest';
import { runAccountLeftovers } from './accountLeftovers.js';
import { memoryDb } from './__mocks__/memoryDb.cjs';

const FOUR_AM = new Date('2026-03-10T07:00:00.000Z');
const order = (extra) => ({
  buyer_uid: 'ana', buyer_name: 'Ana', contact: '51 9', message: 'oi', shipping_address: 'Rua A', product_ids: ['p1'], total_cents: 500, created_at: 1, ...extra,
});
const docs = () => ({
  'platform_config/feature_flags': { account_leftovers_v1: true },
  'users/ana': { deleted: true },
  'users/bia': { full_name: 'Bia' },
  'clubs/c1/store_orders/o1': order({ status: 'delivered' }),
  'clubs/c1/store_orders/o2': order({ status: 'paid' }),
  'clubs/c1/store_orders/o3': order({ status: 'delivered', buyer_uid: 'bia', buyer_name: 'Bia' }),
  'clubs/c1/store_products/p1/reviews/ana': { author_uid: 'ana', author_name: 'Ana', rating: 5 },
  'clubs/c1/store_products/p1/reviews/bia': { author_uid: 'bia', author_name: 'Bia', rating: 4 },
  'clubs/c1/store_products/p1/questions/q1': { author_uid: 'ana', author_name: 'Ana', question: 'Tem azul?' },
  'club_donation_receipts/r1': { user_id: 'ana', user_name: 'Ana', user_photo: 'x', confirmed_amount: 10 },
});
async function run(db, now = FOUR_AM) {
  const logger = { error: vi.fn() };
  await runAccountLeftovers({ db, logger, now });
  expect(logger.error).not.toHaveBeenCalled();
}

it('tira nome e contato de quem saiu, sem tocar nas contas nem em outra pessoa', async () => {
  const db = memoryDb(docs());
  await run(db);
  const get = (path) => db.store.get(path);
  expect(get('clubs/c1/store_orders/o1')).toMatchObject({ buyer_name: '[conta excluída]', contact: '', shipping_address: '', total_cents: 500, status: 'delivered' });
  expect(get('clubs/c1/store_products/p1/reviews/ana')).toMatchObject({ author_name: '[conta excluída]', rating: 5 });
  expect(get('clubs/c1/store_products/p1/questions/q1')).toMatchObject({ author_name: '[conta excluída]', question: 'Tem azul?' });
  expect(get('club_donation_receipts/r1')).toMatchObject({ user_name: '[conta excluída]', user_photo: '', confirmed_amount: 10 });
  expect(get('clubs/c1/store_orders/o3').buyer_name).toBe('Bia');
  expect(get('clubs/c1/store_products/p1/reviews/bia').author_name).toBe('Bia');
});

it('pedido em andamento mantém o contato, e a conta só é marcada quando ele termina', async () => {
  const db = memoryDb(docs());
  await run(db);
  expect(db.store.get('clubs/c1/store_orders/o2').contact).toBe('51 9');
  expect(db.store.get('users/ana').leftovers_cleaned_at).toBeUndefined();
  db.store.get('clubs/c1/store_orders/o2').status = 'delivered';
  await run(db);
  expect(db.store.get('clubs/c1/store_orders/o2').contact).toBe('');
  expect(db.store.get('users/ana').leftovers_cleaned_at).toBeDefined();
});

it('sem a chave, ou fora das 4h, não muda nada', async () => {
  const off = memoryDb({ ...docs(), 'platform_config/feature_flags': {} });
  await run(off);
  expect(off.store.get('club_donation_receipts/r1').user_name).toBe('Ana');
  const day = memoryDb(docs());
  await run(day, new Date('2026-03-10T15:00:00.000Z'));
  expect(day.store.get('club_donation_receipts/r1').user_name).toBe('Ana');
});
