import { describe, it, expect } from 'vitest';
import {
  PRODUCT_STATUS, PAYMENT_METHOD,
  formatBRL, toCents, centsToInput, unitProfitCents, profitMarginPct,
  isInStock, ratingSummary, splitProductData, productCreateSchema, storeSettingsSchema,
  orderCreateSchema, reviewSchema, stockAfterOrder, stockOf, priceLabel, orderNextStep, orderStatusLabel, shippingPending,
} from './products';

describe('store/products domain', () => {
  it('formata e converte dinheiro (centavos ↔ BRL)', () => {
    expect(formatBRL(1290)).toMatch(/12,90/);
    expect(toCents('12,90')).toBe(1290);
    expect(toCents('1.234,56')).toBe(123456);
    expect(toCents(9.9)).toBe(990);
    expect(toCents('30.00')).toBe(3000);
    expect(toCents('12.5')).toBe(1250);
    expect(toCents('1.234')).toBe(123400);
    expect(centsToInput(1290)).toBe('12,90');
  });

  it('calcula lucro e margem', () => {
    expect(unitProfitCents(1000, 600)).toBe(400);
    expect(unitProfitCents(1000, 0)).toBeNull();
    expect(profitMarginPct(1000, 600)).toBe(40);
    expect(profitMarginPct(1000, 0)).toBeNull();
  });

  it('sabe se há estoque, também quando só as opções têm quantidade', () => {
    expect(isInStock({ track_stock: false })).toBe(true);
    expect(isInStock({ track_stock: true, stock_quantity: 0 })).toBe(false);
    expect(isInStock({ track_stock: true, stock_quantity: 3 })).toBe(true);
    const shirt = { track_stock: true, stock_quantity: 0, variants: [{ id: 'm', label: 'M', stock_quantity: 2 }, { id: 'g', label: 'G', stock_quantity: 0 }] };
    expect(stockOf(shirt)).toBe(2);
    expect(isInStock(shirt)).toBe(true);
    expect(isInStock(shirt, shirt.variants[1])).toBe(false);
  });

  it('mostra "a partir de" só quando as opções têm preços diferentes', () => {
    const variants = [{ label: 'M' }, { label: 'G', price_cents: 5000 }];
    expect(priceLabel({ price_cents: 4500, variants })).toMatch(/^A partir de .*45,00/);
    expect(priceLabel({ price_cents: 4500, variants: [variants[0]] })).toMatch(/^R\$.*45,00/);
  });

  it('resume avaliações', () => {
    expect(ratingSummary([])).toEqual({ average: 0, count: 0 });
    expect(ratingSummary([{ rating: 5 }, { rating: 4 }])).toEqual({ average: 4.5, count: 2 });
  });

  it('separa dados públicos dos privados', () => {
    const { publicData, privateData } = splitProductData({
      name: 'X', price_cents: 100, cost_cents: 50, suppliers: [{ name: 'F' }], internal_notes: 'oi',
    });
    expect(publicData).toEqual({ name: 'X', price_cents: 100 });
    expect(privateData).toEqual({ cost_cents: 50, suppliers: [{ name: 'F' }], internal_notes: 'oi' });
  });

  it('valida schema de produto (create) com defaults', () => {
    const parsed = productCreateSchema.parse({ name: 'Coleira', price_cents: 2500 });
    expect(parsed.status).toBe(PRODUCT_STATUS.ACTIVE);
    expect(parsed.track_stock).toBe(true);
    expect(parsed.images).toEqual([]);
    expect(() => productCreateSchema.parse({ name: 'Coleira', price_cents: 0 })).toThrow('Informe o preço');
  });

  it('valida configurações da loja e URL externa', () => {
    const s = storeSettingsSchema.parse({ enabled: true, public_visible: true });
    expect(s.accepts_to_arrange).toBe(true);
    expect(() => storeSettingsSchema.parse({ external_checkout_url: 'not-a-url' })).toThrow();
    expect(storeSettingsSchema.parse({ external_checkout_url: '' }).external_checkout_url).toBe('');
  });

  it('valida pedido e avaliação', () => {
    const order = orderCreateSchema.parse({
      items: [{ product_id: 'p1', name: 'X', price_cents: 1000, qty: 2 }],
      buyer_name: 'Ana', contact: 'ana@x.com', payment_method: PAYMENT_METHOD.PIX,
    });
    expect(order.items[0].qty).toBe(2);
    expect(() => orderCreateSchema.parse({ items: [], buyer_name: 'Ana', contact: 'x' })).toThrow();
    expect(() => orderCreateSchema.parse({ ...order, delivery_method: 'shipping', shipping_address: '' })).toThrow('Informe o endereço de entrega');
    expect(() => reviewSchema.parse({ rating: 9 })).toThrow();
    expect(reviewSchema.parse({ rating: 5 }).comment).toBe('');
  });
});

describe('andamento do pedido', () => {
  const steps = (delivery_method) => {
    const seen = [];
    for (let order = { status: 'pending', delivery_method }; orderNextStep(order); order = { ...order, status: orderNextStep(order).status }) seen.push(orderNextStep(order).label);
    return seen;
  };

  it('segue até o fim, com as palavras de quem envia e de quem entrega no abrigo', () => {
    expect(steps('shipping')).toEqual(['Confirmar pedido', 'Recebi o pagamento', 'Enviei o pedido', 'Foi entregue']);
    expect(steps('pickup')).toEqual(['Confirmar pedido', 'Recebi o pagamento', 'Está pronto para retirar', 'Já retirou']);
    expect(orderStatusLabel('shipped', 'pickup')).toBe('Pronto para retirar');
    expect(orderStatusLabel('shipped', 'shipping')).toBe('A caminho');
  });

  it('só entrega com endereço espera o frete', () => {
    expect(shippingPending({ delivery_method: 'shipping' })).toBe(true);
    expect(shippingPending({ delivery_method: 'shipping', shipping_cents: 0 })).toBe(false);
    expect(shippingPending({ delivery_method: 'pickup' })).toBe(false);
  });
});

describe('stockAfterOrder', () => {
  const product = {
    track_stock: true, stock_quantity: 5,
    variants: [{ id: 'p', stock_quantity: 2 }, { id: 'g' }],
  };

  it('tira da variação que tem estoque próprio e do produto nas demais', () => {
    expect(stockAfterOrder(product, [{ variant_id: 'p', qty: 1 }, { variant_id: 'g', qty: 2 }], -1)).toEqual({
      stock_quantity: 3, variants: [{ id: 'p', stock_quantity: 1 }, { id: 'g' }],
    });
  });

  it('devolve ao cancelar e nunca fica negativo', () => {
    expect(stockAfterOrder({ track_stock: true, stock_quantity: 3 }, [{ qty: 2 }], 1)).toEqual({ stock_quantity: 5 });
    expect(stockAfterOrder({ track_stock: true, stock_quantity: 1 }, [{ qty: 4 }], -1)).toEqual({ stock_quantity: 0 });
  });

  it('não mexe em produto sem controle de estoque', () => {
    expect(stockAfterOrder({ track_stock: false, stock_quantity: 0 }, [{ qty: 1 }], -1)).toBeNull();
  });
});
