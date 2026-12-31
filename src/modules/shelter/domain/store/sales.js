/** Resumo das vendas da loja, a partir dos pedidos já carregados. */
import { parseTimestamp } from '@/core/utils/timestamp';
import { ORDER_STATUS, orderHoldsStock } from './products';

const DAY = 24 * 60 * 60 * 1000;
const isPaid = (order) => orderHoldsStock(order.status) && order.status !== ORDER_STATUS.CONFIRMED;

/** `days` 0 = desde o começo. Valores em centavos. */
export function salesSummary(orders, days = 30, now = Date.now()) {
  const since = days ? now - days * DAY : 0;
  const inPeriod = orders.filter((o) => (parseTimestamp(o.created_at)?.getTime() || 0) >= since);
  const paid = inPeriod.filter(isPaid);
  const waiting = inPeriod.filter((o) => o.status === ORDER_STATUS.PENDING || o.status === ORDER_STATUS.CONFIRMED);
  const sum = (list) => list.reduce((total, o) => total + (o.total_cents || 0), 0);

  const products = new Map();
  for (const item of paid.flatMap((o) => o.items || [])) {
    const row = products.get(item.product_id) || { id: item.product_id, name: item.name, units: 0, cents: 0 };
    row.units += item.qty;
    row.cents += item.qty * item.price_cents;
    products.set(item.product_id, row);
  }
  return {
    paidCents: sum(paid),
    paidOrders: paid.length,
    waitingCents: sum(waiting),
    waitingOrders: waiting.length,
    units: [...products.values()].reduce((total, p) => total + p.units, 0),
    products: [...products.values()].sort((a, b) => b.cents - a.cents || b.units - a.units),
  };
}
