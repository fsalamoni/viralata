/**
 * @fileoverview Carrinho da loja. Vive no aparelho da pessoa (localStorage),
 * junta produtos de vários abrigos e vira um pedido por abrigo.
 */
import {
  DELIVERY_METHOD, DELIVERY_METHOD_ORDER, PAYMENT_METHOD, PAYMENT_METHOD_LABEL, PRODUCT_STATUS,
  formatBRL, needsAddress, priceOf, productVariants, stockOf,
} from './products';

/** Teto de segurança para itens/quantidades (evita payloads absurdos). */
export const CART_LIMITS = Object.freeze({
  MAX_LINES: 60, // linhas distintas no carrinho
  MAX_QTY_PER_LINE: 99, // unidades por linha
});

// ─── Identidade / normalização de item ──────────────────────────────────────

/**
 * Chave estável de uma linha do carrinho: mesmo produto + mesma variação de um
 * mesmo abrigo é a MESMA linha (soma quantidades).
 */
export function cartLineKey({ club_id, product_id, variant_id } = {}) {
  return `${club_id || ''}::${product_id || ''}::${variant_id || ''}`;
}

function clampInt(n, min, max) {
  const v = Math.trunc(Number(n));
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

/** Quantidade máxima vendável de uma linha (respeita estoque, se controlado). */
export function maxQtyFor(item) {
  const cap = CART_LIMITS.MAX_QTY_PER_LINE;
  if (!item) return cap;
  if (item.track_stock && Number.isFinite(Number(item.stock_quantity))) {
    return clampInt(Math.min(cap, Math.max(0, Number(item.stock_quantity))), 0, cap);
  }
  return cap;
}

/** Normaliza um item recebido da UI em uma linha de carrinho canônica. */
export function normalizeCartItem(raw = {}) {
  const item = {
    club_id: String(raw.club_id || ''),
    club_name: String(raw.club_name || 'Abrigo'),
    product_id: String(raw.product_id || raw.id || ''),
    name: String(raw.name || 'Produto'),
    price_cents: Math.max(0, Math.trunc(Number(raw.price_cents) || 0)),
    image_url: raw.image_url || raw.images?.[0]?.url || null,
    variant_id: raw.variant_id ? String(raw.variant_id) : null,
    variant_label: raw.variant_label ? String(raw.variant_label) : null,
    track_stock: Boolean(raw.track_stock),
    stock_quantity: Number.isFinite(Number(raw.stock_quantity)) ? Math.max(0, Math.trunc(Number(raw.stock_quantity))) : null,
    delivery_methods: Array.isArray(raw.delivery_methods) ? raw.delivery_methods : [],
    shipping_cost_cents: Number.isFinite(raw.shipping_cost_cents) ? raw.shipping_cost_cents : null,
    qty: clampInt(raw.qty ?? 1, 1, CART_LIMITS.MAX_QTY_PER_LINE),
  };
  item.key = cartLineKey(item);
  return item;
}

/** Linha do carrinho a partir do produto e da opção escolhida. */
export function toCartItem(product, variant, club, qty = 1) {
  return normalizeCartItem({
    club_id: club.id,
    club_name: club.name,
    product_id: product.id,
    name: product.name,
    price_cents: priceOf(product, variant),
    image_url: product.images?.[0]?.url,
    variant_id: variant?.id,
    variant_label: variant?.label,
    track_stock: product.track_stock,
    stock_quantity: product.track_stock ? stockOf(product, variant) : 0,
    delivery_methods: product.delivery_methods,
    shipping_cost_cents: product.shipping_cost_cents,
    qty,
  });
}

/** Compara a linha com o produto de agora: `{ item, change }`. `item` nulo quando não dá mais para comprar. */
export function refreshCartItem(item, product) {
  const name = item.variant_label ? `${item.name} (${item.variant_label})` : item.name;
  const variant = item.variant_id ? productVariants(product).find((v) => v.id === item.variant_id) : null;
  const forSale = product?.status === PRODUCT_STATUS.ACTIVE && (variant || !item.variant_id);
  const left = forSale ? stockOf(product, variant) : 0;
  if (left <= 0) return { item: null, change: `${name} não está mais à venda.` };

  const fresh = toCartItem(product, variant, { id: item.club_id, name: item.club_name }, Math.min(item.qty, left));
  const delivery = (it) => JSON.stringify([it.delivery_methods, it.shipping_cost_cents]);
  let change = null;
  if (fresh.price_cents !== item.price_cents) change = `${name} agora custa ${formatBRL(fresh.price_cents)}.`;
  else if (fresh.qty < item.qty) change = `${name}: só há ${fresh.qty} em estoque.`;
  else if (delivery(fresh) !== delivery(item)) change = `Mudou a entrega de ${name}.`;
  return { item: fresh, change };
}

// ─── Estado do carrinho ─────────────────────────────────────────────────────

export function emptyCart() {
  return { items: [] };
}

/** Garante a forma `{ items: [...] }` a partir de qualquer valor persistido. */
export function normalizeCart(value) {
  const items = Array.isArray(value?.items) ? value.items : [];
  const seen = new Map();
  for (const raw of items) {
    if (!raw || !raw.product_id || !raw.club_id) continue;
    const it = normalizeCartItem(raw);
    if (!it.product_id || !it.club_id) continue;
    // Mescla duplicatas (mesma chave) somando quantidades.
    const prev = seen.get(it.key);
    if (prev) {
      prev.qty = clampInt(prev.qty + it.qty, 1, Math.max(1, maxQtyFor(prev)));
    } else if (seen.size < CART_LIMITS.MAX_LINES) {
      seen.set(it.key, it);
    }
  }
  return { items: Array.from(seen.values()) };
}

/** Adiciona (ou soma) uma linha, respeitando estoque e limites. Retorna NOVO carrinho. */
export function addToCart(cart, rawItem, qty = 1) {
  const base = normalizeCart(cart);
  const incoming = normalizeCartItem({ ...rawItem, qty: 1 });
  if (!incoming.product_id || !incoming.club_id) return base;
  const addQty = clampInt(qty, 1, CART_LIMITS.MAX_QTY_PER_LINE);
  const items = [...base.items];
  const idx = items.findIndex((i) => i.key === incoming.key);
  if (idx >= 0) {
    const merged = { ...items[idx] };
    const cap = maxQtyFor(merged);
    if (cap <= 0) return base; // sem estoque: mantém como está
    merged.qty = clampInt(merged.qty + addQty, 1, cap);
    items[idx] = merged;
  } else {
    if (items.length >= CART_LIMITS.MAX_LINES) return base;
    const cap = maxQtyFor(incoming);
    if (cap <= 0) return base; // sem estoque: não adiciona
    incoming.qty = clampInt(addQty, 1, cap);
    items.push(incoming);
  }
  return { items };
}

/** Define a quantidade de uma linha (remove se <= 0). Retorna NOVO carrinho. */
export function setCartQty(cart, key, qty) {
  const base = normalizeCart(cart);
  const items = [];
  for (const it of base.items) {
    if (it.key !== key) { items.push(it); continue; }
    const cap = maxQtyFor(it);
    const next = clampInt(qty, 0, cap);
    if (next > 0) items.push({ ...it, qty: next });
    // next === 0 → remove
  }
  return { items };
}

export function removeFromCart(cart, key) {
  const base = normalizeCart(cart);
  return { items: base.items.filter((i) => i.key !== key) };
}

export function clearCart() {
  return emptyCart();
}

/** Remove todas as linhas de um abrigo (usado após checkout daquele abrigo). */
export function clearShelterFromCart(cart, clubId) {
  const base = normalizeCart(cart);
  return { items: base.items.filter((i) => i.club_id !== clubId) };
}

// ─── Totais / agrupamento ───────────────────────────────────────────────────

export function lineTotalCents(item) {
  return Math.max(0, Math.trunc(Number(item?.price_cents) || 0)) * clampInt(item?.qty ?? 0, 0, CART_LIMITS.MAX_QTY_PER_LINE);
}

export function cartCount(cart) {
  return normalizeCart(cart).items.reduce((acc, i) => acc + (Number(i.qty) || 0), 0);
}

export function cartSubtotalCents(cart) {
  return normalizeCart(cart).items.reduce((acc, i) => acc + lineTotalCents(i), 0);
}

export function isCartEmpty(cart) {
  return normalizeCart(cart).items.length === 0;
}

/** Agrupa o carrinho por abrigo → [{ club_id, club_name, items, subtotal_cents, count }]. */
export function groupCartByShelter(cart) {
  const base = normalizeCart(cart);
  const groups = new Map();
  for (const it of base.items) {
    if (!groups.has(it.club_id)) {
      groups.set(it.club_id, { club_id: it.club_id, club_name: it.club_name, items: [], subtotal_cents: 0, count: 0 });
    }
    const g = groups.get(it.club_id);
    g.items.push(it);
    g.subtotal_cents += lineTotalCents(it);
    g.count += Number(it.qty) || 0;
  }
  return Array.from(groups.values());
}

/**
 * Formas de receber que servem para todos os itens. Produto sem forma marcada
 * aceita qualquer uma; sem nenhuma em comum, combina com o abrigo.
 */
export function deliveryOptions(items) {
  const lists = items.map((it) => it.delivery_methods).filter((list) => list?.length);
  const common = DELIVERY_METHOD_ORDER.filter((m) => lists.length && lists.every((list) => list.includes(m)));
  return common.length ? common : [DELIVERY_METHOD.TO_ARRANGE];
}

/** Frete do pedido: o maior entre os itens, uma vez só. `null` quando falta combinar. */
export function shippingCents(items, method) {
  if (!needsAddress(method)) return 0;
  const costs = items.map((it) => it.shipping_cost_cents).filter(Number.isFinite);
  return costs.length ? Math.max(...costs) : null;
}

/**
 * Um pedido por abrigo, no formato de `orderCreateSchema`. `choices[clubId]`
 * traz a forma de pagar e de receber daquele abrigo.
 */
export function cartToOrderPayloads(cart, buyer, choices = {}) {
  return groupCartByShelter(cart).map((g) => {
    const { payment_method, delivery_method = deliveryOptions(g.items)[0] } = choices[g.club_id] || {};
    return {
      club_id: g.club_id,
      club_name: g.club_name,
      payload: {
        items: g.items.map((it) => ({
          product_id: it.product_id,
          name: it.name,
          price_cents: it.price_cents,
          qty: it.qty,
          ...(it.image_url ? { image_url: it.image_url } : {}),
          ...(it.variant_id ? { variant_id: it.variant_id, variant_label: it.variant_label } : {}),
        })),
        buyer_name: buyer.name,
        contact: buyer.contact,
        message: buyer.message,
        shelter_name: g.club_name,
        payment_method,
        delivery_method,
        shipping_address: needsAddress(delivery_method) ? buyer.address : '',
        shipping_cents: shippingCents(g.items, delivery_method) ?? undefined,
      },
    };
  });
}

/** Formas de pagar que o abrigo aceita, na ordem em que aparecem: `[[id, nome], ...]`. Na retirada, só para quem retira. */
export function paymentOptions(settings, delivery) {
  const s = settings || {};
  const list = [
    s.accepts_pix && s.pix_key && PAYMENT_METHOD.PIX,
    s.external_checkout_url && PAYMENT_METHOD.EXTERNAL_LINK,
    s.accepts_cash_on_pickup && !needsAddress(delivery) && PAYMENT_METHOD.CASH_ON_PICKUP,
    s.accepts_to_arrange !== false && PAYMENT_METHOD.TO_ARRANGE,
  ].filter(Boolean);
  return (list.length ? list : [PAYMENT_METHOD.TO_ARRANGE]).map((id) => [id, PAYMENT_METHOD_LABEL[id]]);
}

/** O que mostrar a quem vai pagar. Forma que o abrigo não aceita mais vira "a combinar". */
export function paymentInstructions(settings, methodId) {
  const id = paymentOptions(settings).some(([key]) => key === methodId) ? methodId : PAYMENT_METHOD.TO_ARRANGE;
  return {
    title: PAYMENT_METHOD_LABEL[id],
    ...{
      [PAYMENT_METHOD.PIX]: { pix_key: settings?.pix_key, note: 'Depois de pagar, mande o comprovante ao abrigo.' },
      [PAYMENT_METHOD.EXTERNAL_LINK]: { url: settings?.external_checkout_url, note: 'O pagamento abre na página que o abrigo usa.' },
      [PAYMENT_METHOD.CASH_ON_PICKUP]: { note: 'Combine a retirada com o abrigo e pague na hora.' },
      [PAYMENT_METHOD.TO_ARRANGE]: { note: 'O abrigo fala com você para combinar o pagamento e a entrega.' },
    }[id],
  };
}
