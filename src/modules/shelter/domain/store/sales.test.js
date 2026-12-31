import { describe, it, expect } from 'vitest';
import { salesSummary } from './sales';

const now = Date.parse('2026-12-31T12:00:00Z');
const order = (status, total_cents, daysAgo, items = []) => ({ status, total_cents, items, created_at: new Date(now - daysAgo * 86_400_000).toISOString() });
const shirt = { product_id: 'p1', name: 'Camiseta', price_cents: 4500 };

describe('salesSummary', () => {
  const orders = [
    order('delivered', 10_500, 1, [{ ...shirt, qty: 2 }]),
    order('paid', 4500, 2, [{ ...shirt, qty: 1 }]),
    order('confirmed', 3000, 3), order('pending', 1000, 3), order('cancelled', 9999, 3),
    order('delivered', 4500, 90, [{ ...shirt, qty: 1 }]),
  ];

  it('separa o que entrou do que falta receber, no período', () => {
    expect(salesSummary(orders, 30, now)).toEqual({
      paidCents: 15_000, paidOrders: 2, waitingCents: 4000, waitingOrders: 2, units: 3,
      products: [{ id: 'p1', name: 'Camiseta', units: 3, cents: 13_500 }],
    });
  });

  it('zero dias é desde o começo', () => {
    expect(salesSummary(orders, 0, now).paidOrders).toBe(3);
  });
});
