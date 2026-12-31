import { describe, it, expect } from 'vitest';
import { PAYMENT_METHOD } from './products';
import {
  emptyCart, normalizeCart, addToCart, setCartQty, removeFromCart,
  clearShelterFromCart, cartCount, cartSubtotalCents, isCartEmpty,
  groupCartByShelter, cartToOrderPayloads, cartLineKey, maxQtyFor,
  deliveryOptions, shippingCents, paymentOptions, paymentInstructions, refreshCartItem, toCartItem,
  CART_LIMITS,
} from './storeCart';

const itemA = { club_id: 'c1', club_name: 'Abrigo 1', product_id: 'p1', name: 'Coleira', price_cents: 1000, track_stock: true, stock_quantity: 3 };
const itemB = { club_id: 'c2', club_name: 'Abrigo 2', product_id: 'p9', name: 'Ração', price_cents: 2500, track_stock: false };

describe('store/storeCart — carrinho', () => {
  it('adiciona itens e soma quantidades da mesma linha', () => {
    let cart = emptyCart();
    cart = addToCart(cart, itemA, 1);
    cart = addToCart(cart, itemA, 1);
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0].qty).toBe(2);
    expect(cartCount(cart)).toBe(2);
    expect(cartSubtotalCents(cart)).toBe(2000);
  });

  it('trata variações como linhas distintas', () => {
    let cart = emptyCart();
    cart = addToCart(cart, { ...itemA, variant_id: 'v1', variant_label: 'P' }, 1);
    cart = addToCart(cart, { ...itemA, variant_id: 'v2', variant_label: 'G' }, 1);
    expect(cart.items).toHaveLength(2);
    expect(cartLineKey(cart.items[0])).not.toBe(cartLineKey(cart.items[1]));
  });

  it('respeita o estoque ao adicionar (clamp) e não passa do disponível', () => {
    let cart = emptyCart();
    cart = addToCart(cart, itemA, 10); // estoque 3
    expect(cart.items[0].qty).toBe(3);
    expect(maxQtyFor(cart.items[0])).toBe(3);
  });

  it('não adiciona item esgotado (estoque 0)', () => {
    let cart = emptyCart();
    cart = addToCart(cart, { ...itemA, stock_quantity: 0 }, 1);
    expect(isCartEmpty(cart)).toBe(true);
  });

  it('atualiza quantidade e remove quando 0', () => {
    let cart = addToCart(emptyCart(), itemA, 2);
    const key = cart.items[0].key;
    cart = setCartQty(cart, key, 1);
    expect(cart.items[0].qty).toBe(1);
    cart = setCartQty(cart, key, 0);
    expect(isCartEmpty(cart)).toBe(true);
  });

  it('remove item por chave e limpa por abrigo', () => {
    let cart = emptyCart();
    cart = addToCart(cart, itemA, 1);
    cart = addToCart(cart, itemB, 1);
    expect(cart.items).toHaveLength(2);
    cart = removeFromCart(cart, cart.items[0].key);
    expect(cart.items).toHaveLength(1);
    cart = addToCart(cart, itemA, 1);
    cart = clearShelterFromCart(cart, 'c2');
    expect(cart.items.every((i) => i.club_id === 'c1')).toBe(true);
  });

  it('normaliza carrinho persistido inválido, descartando itens sem ids', () => {
    const cart = normalizeCart({ items: [{ name: 'x' }, itemA, null, 'nope'] });
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0].product_id).toBe('p1');
  });

  it('agrupa por abrigo com subtotal e contagem', () => {
    let cart = emptyCart();
    cart = addToCart(cart, itemA, 2); // 2000
    cart = addToCart(cart, itemB, 1); // 2500
    const groups = groupCartByShelter(cart);
    expect(groups).toHaveLength(2);
    const g1 = groups.find((g) => g.club_id === 'c1');
    expect(g1.subtotal_cents).toBe(2000);
    expect(g1.count).toBe(2);
  });

  it('vira um pedido por abrigo, com frete e endereço só para quem recebe em casa', () => {
    let cart = addToCart(emptyCart(), { ...itemA, variant_id: 'v1', variant_label: 'P', delivery_methods: ['pickup', 'shipping'], shipping_cost_cents: 1500 }, 2);
    cart = addToCart(cart, itemB, 1);
    const buyer = { name: 'Ana', contact: 'ana@x.com', message: 'oi', address: 'Rua 1' };
    const [first, second] = cartToOrderPayloads(cart, buyer, { c1: { payment_method: PAYMENT_METHOD.PIX, delivery_method: 'shipping' } });
    expect(first).toMatchObject({
      club_id: 'c1',
      payload: {
        buyer_name: 'Ana', shelter_name: 'Abrigo 1', payment_method: 'pix', delivery_method: 'shipping', shipping_address: 'Rua 1', shipping_cents: 1500,
        items: [{ product_id: 'p1', name: 'Coleira', qty: 2, variant_id: 'v1', variant_label: 'P' }],
      },
    });
    expect(second).toMatchObject({ club_id: 'c2', payload: { delivery_method: 'to_arrange', shipping_address: '', shipping_cents: 0 } });
  });

  it('limita o número de linhas do carrinho', () => {
    let cart = emptyCart();
    for (let i = 0; i < CART_LIMITS.MAX_LINES + 5; i += 1) {
      cart = addToCart(cart, { ...itemB, product_id: `p${i}` }, 1);
    }
    expect(cart.items.length).toBeLessThanOrEqual(CART_LIMITS.MAX_LINES);
  });
});

describe('como receber e como pagar', () => {
  it('oferece o que serve para todos os itens', () => {
    expect(deliveryOptions([{ delivery_methods: ['pickup', 'shipping'] }, { delivery_methods: ['shipping'] }, {}])).toEqual(['shipping']);
    expect(deliveryOptions([{ delivery_methods: ['pickup'] }, { delivery_methods: ['shipping'] }])).toEqual(['to_arrange']);
  });

  it('cobra o maior frete uma vez, e sem valor fica a combinar', () => {
    expect(shippingCents([{ shipping_cost_cents: 1000 }, { shipping_cost_cents: 1500 }], 'shipping')).toBe(1500);
    expect(shippingCents([{ shipping_cost_cents: null }], 'shipping')).toBeNull();
    expect(shippingCents([{ shipping_cost_cents: 1000 }], 'pickup')).toBe(0);
  });

  it('pagar na retirada só aparece para quem retira', () => {
    const settings = { accepts_pix: true, pix_key: 'x@y', accepts_cash_on_pickup: true, accepts_to_arrange: false };
    expect(paymentOptions(settings, 'pickup').map(([id]) => id)).toEqual(['pix', 'cash_on_pickup']);
    expect(paymentOptions(settings, 'shipping').map(([id]) => id)).toEqual(['pix']);
    expect(paymentOptions({ accepts_to_arrange: false }).map(([id]) => id)).toEqual(['to_arrange']);
  });

  it('mostra a chave Pix, ou "a combinar" se o abrigo tirou o Pix', () => {
    expect(paymentInstructions({ accepts_pix: true, pix_key: 'chave@pix' }, 'pix').pix_key).toBe('chave@pix');
    expect(paymentInstructions({}, 'pix')).toMatchObject({ title: 'A combinar com o abrigo' });
  });
});

describe('refreshCartItem', () => {
  const product = { id: 'p1', name: 'Coleira', status: 'active', price_cents: 1000, track_stock: true, stock_quantity: 3 };
  const line = toCartItem(product, null, { id: 'c1', name: 'Abrigo 1' }, 2);

  it('não avisa nada quando está igual', () => {
    expect(refreshCartItem(line, product)).toEqual({ item: line, change: null });
  });

  it('avisa preço novo, falta de estoque e produto que saiu', () => {
    expect(refreshCartItem(line, { ...product, price_cents: 1200 })).toMatchObject({ item: { price_cents: 1200 }, change: expect.stringMatching(/agora custa .*12,00/) });
    expect(refreshCartItem(line, { ...product, stock_quantity: 1 })).toMatchObject({ item: { qty: 1 }, change: 'Coleira: só há 1 em estoque.' });
    for (const gone of [null, { ...product, status: 'paused' }, { ...product, stock_quantity: 0 }]) {
      expect(refreshCartItem(line, gone)).toEqual({ item: null, change: 'Coleira não está mais à venda.' });
    }
  });
});
