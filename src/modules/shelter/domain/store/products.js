/**
 * @fileoverview Loja do abrigo: produtos, configurações da loja,
 * pedidos, perguntas e avaliações. Puro (sem Firebase): enums, rótulos,
 * schemas zod, helpers de dinheiro/lucro e utilidades.
 *
 * Privacidade: custos, fornecedores e notas internas são dados de GESTÃO e
 * NÃO podem vazar para o público. Por isso o produto é dividido em:
 *   - doc público (`store_products/{id}`): nome, descrição, preço, mídias,
 *     entrega/frete, disponibilidade — o que a loja e o Mercado mostram;
 *   - doc privado (`store_products/{id}/private/main`): custo, fornecedores,
 *     margem e notas internas — leitura só para gestores do abrigo (rules).
 * `PRODUCT_PRIVATE_FIELDS` marca quais campos o serviço move para o doc
 * privado ao gravar.
 */
import { z } from 'zod';

// ─── Enums ────────────────────────────────────────────────────────────────

/** Situação do produto na loja. Qualquer valor antigo (rascunho, esgotado, arquivado) conta como fora da loja. */
export const PRODUCT_STATUS = Object.freeze({ ACTIVE: 'active', PAUSED: 'paused' });

/** Categorias de produto (loja de abrigo: brechó pet, artesanato, ração etc.). */
export const PRODUCT_CATEGORY = Object.freeze({
  ACCESSORIES: 'accessories',
  FOOD_TREATS: 'food_treats',
  TOYS: 'toys',
  HYGIENE: 'hygiene',
  APPAREL: 'apparel',
  BEDS_HOUSES: 'beds_houses',
  HANDMADE: 'handmade',
  HEALTH: 'health',
  BOOKS: 'books',
  OTHER: 'other',
});

export const PRODUCT_CATEGORY_ORDER = Object.freeze(Object.values(PRODUCT_CATEGORY));

export const PRODUCT_CATEGORY_LABEL = Object.freeze({
  [PRODUCT_CATEGORY.ACCESSORIES]: 'Acessórios',
  [PRODUCT_CATEGORY.FOOD_TREATS]: 'Ração e petiscos',
  [PRODUCT_CATEGORY.TOYS]: 'Brinquedos',
  [PRODUCT_CATEGORY.HYGIENE]: 'Higiene',
  [PRODUCT_CATEGORY.APPAREL]: 'Vestuário',
  [PRODUCT_CATEGORY.BEDS_HOUSES]: 'Camas e casinhas',
  [PRODUCT_CATEGORY.HANDMADE]: 'Artesanato',
  [PRODUCT_CATEGORY.HEALTH]: 'Saúde e cuidados',
  [PRODUCT_CATEGORY.BOOKS]: 'Livros',
  [PRODUCT_CATEGORY.OTHER]: 'Outros',
});

/** Formas de entrega oferecidas por produto. */
export const DELIVERY_METHOD = Object.freeze({
  PICKUP: 'pickup', // retirada no abrigo
  LOCAL_DELIVERY: 'local_delivery', // entrega local (motoboy/combinado)
  SHIPPING: 'shipping', // envio (Correios/transportadora)
  TO_ARRANGE: 'to_arrange', // a combinar
});

export const DELIVERY_METHOD_LABEL = Object.freeze({
  [DELIVERY_METHOD.PICKUP]: 'Retirar no abrigo',
  [DELIVERY_METHOD.LOCAL_DELIVERY]: 'Entrega na região',
  [DELIVERY_METHOD.SHIPPING]: 'Correios ou transportadora',
  [DELIVERY_METHOD.TO_ARRANGE]: 'A combinar com o abrigo',
});

export const DELIVERY_METHOD_ORDER = Object.freeze(Object.values(DELIVERY_METHOD));

/** Só estas pedem endereço e podem ter frete. */
export const needsAddress = (method) => method === DELIVERY_METHOD.SHIPPING || method === DELIVERY_METHOD.LOCAL_DELIVERY;

/** Formas de pagamento: o dinheiro vai direto de quem compra para o abrigo. */
export const PAYMENT_METHOD = Object.freeze({
  PIX: 'pix', // chave PIX do abrigo (QR/copia-e-cola exibido ao comprador)
  TO_ARRANGE: 'to_arrange', // combinar diretamente com o abrigo
  EXTERNAL_LINK: 'external_link', // link de checkout externo do próprio abrigo
  CASH_ON_PICKUP: 'cash_on_pickup', // dinheiro/maquininha na retirada
});

export const PAYMENT_METHOD_LABEL = Object.freeze({
  [PAYMENT_METHOD.PIX]: 'Pix',
  [PAYMENT_METHOD.TO_ARRANGE]: 'A combinar com o abrigo',
  [PAYMENT_METHOD.EXTERNAL_LINK]: 'Link de pagamento do abrigo',
  [PAYMENT_METHOD.CASH_ON_PICKUP]: 'Dinheiro ou cartão na retirada',
});

/** Situação de um pedido. */
export const ORDER_STATUS = Object.freeze({
  PENDING: 'pending', // esperando o abrigo confirmar
  CONFIRMED: 'confirmed', // confirmado, esperando o pagamento
  PAID: 'paid', // pagamento recebido (quem confirma é o abrigo)
  SHIPPED: 'shipped', // a caminho, ou pronto para retirar
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
});

/** Na ordem em que o pedido anda. */
export const ORDER_STATUS_ORDER = Object.freeze(Object.values(ORDER_STATUS));

const ORDER_STATUS_LABEL = {
  [ORDER_STATUS.PENDING]: 'Esperando o abrigo',
  [ORDER_STATUS.CONFIRMED]: 'Confirmado',
  [ORDER_STATUS.PAID]: 'Pago',
  [ORDER_STATUS.SHIPPED]: 'A caminho',
  [ORDER_STATUS.DELIVERED]: 'Entregue',
  [ORDER_STATUS.CANCELLED]: 'Cancelado',
};
const PICKUP_STATUS_LABEL = { [ORDER_STATUS.SHIPPED]: 'Pronto para retirar', [ORDER_STATUS.DELIVERED]: 'Retirado' };

/** Nome da situação; quem vai buscar no abrigo não lê "a caminho". */
export function orderStatusLabel(status, delivery) {
  return (delivery === DELIVERY_METHOD.PICKUP && PICKUP_STATUS_LABEL[status]) || ORDER_STATUS_LABEL[status] || status;
}

/** Variante do `Badge` para cada situação do pedido. */
export const ORDER_STATUS_TONE = Object.freeze({
  [ORDER_STATUS.PENDING]: 'warning',
  [ORDER_STATUS.CONFIRMED]: 'secondary',
  [ORDER_STATUS.PAID]: 'secondary',
  [ORDER_STATUS.SHIPPED]: 'default',
  [ORDER_STATUS.DELIVERED]: 'success',
  [ORDER_STATUS.CANCELLED]: 'outline',
});

/** Entrega com frete que o abrigo ainda não informou: o total pode mudar. */
export const shippingPending = (order) => needsAddress(order.delivery_method) && !Number.isFinite(order.shipping_cents);

/** Pedido que ainda pede alguma coisa de alguém. */
export const isOpenOrder = (order) => order.status !== ORDER_STATUS.DELIVERED && order.status !== ORDER_STATUS.CANCELLED;

/** Próximo passo do pedido, na ordem em que o abrigo trabalha: `{ status, label }`. */
export function orderNextStep(order) {
  const pickup = order.delivery_method === DELIVERY_METHOD.PICKUP;
  return {
    [ORDER_STATUS.PENDING]: { status: ORDER_STATUS.CONFIRMED, label: 'Confirmar pedido' },
    [ORDER_STATUS.CONFIRMED]: { status: ORDER_STATUS.PAID, label: 'Recebi o pagamento' },
    [ORDER_STATUS.PAID]: { status: ORDER_STATUS.SHIPPED, label: pickup ? 'Está pronto para retirar' : 'Enviei o pedido' },
    [ORDER_STATUS.SHIPPED]: { status: ORDER_STATUS.DELIVERED, label: pickup ? 'Já retirou' : 'Foi entregue' },
  }[order.status];
}

/** Pedido confirmado reserva estoque; pendente e cancelado, não. */
export function orderHoldsStock(status) {
  return status !== ORDER_STATUS.PENDING && status !== ORDER_STATUS.CANCELLED;
}

/**
 * Campos de estoque do produto depois de tirar (`sign` -1) ou devolver (+1) os
 * itens do pedido. `null` quando o produto não controla estoque.
 */
export function stockAfterOrder(product, items, sign) {
  if (!product?.track_stock) return null;
  const add = (value, qty) => Math.max(0, (Number(value) || 0) + sign * (Number(qty) || 0));
  let stock = product.stock_quantity;
  let variants = Array.isArray(product.variants) ? product.variants : null;
  let variantChanged = false;
  for (const it of items) {
    const own = variants?.find((v) => v.id === it.variant_id && Number.isFinite(v.stock_quantity));
    if (own) {
      variants = variants.map((v) => (v === own ? { ...v, stock_quantity: add(v.stock_quantity, it.qty) } : v));
      variantChanged = true;
    } else stock = add(stock, it.qty);
  }
  return { ...(stock !== product.stock_quantity ? { stock_quantity: stock } : {}), ...(variantChanged ? { variants } : {}) };
}

/** Tipo de mídia de produto. */
export const MEDIA_TYPE = Object.freeze({ IMAGE: 'image', VIDEO: 'video' });

/**
 * Campos que vivem SÓ no doc privado do produto (gestão). O serviço os remove
 * do doc público ao gravar e os grava em `store_products/{id}/private/main`.
 */
export const PRODUCT_PRIVATE_FIELDS = Object.freeze([
  'cost_cents', 'suppliers', 'internal_notes',
]);

// ─── Helpers de dinheiro / lucro ────────────────────────────────────────────

/** Formata centavos (inteiro) em BRL. */
export function formatBRL(cents) {
  const v = Number.isFinite(cents) ? cents : 0;
  return (v / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Converte string "12,90" | "12.90" | 12.9 para centavos inteiros. */
export function toCents(value) {
  if (value == null || value === '') return 0;
  if (typeof value === 'number') return Math.round(value * 100);
  const text = String(value).replace(/\s/g, '');
  // Teclado de celular às vezes só tem ponto: "30.00" são 30 reais; "1.234" são mil.
  const normalized = /^\d+\.\d{1,2}$/.test(text) ? text : text.replace(/\./g, '').replace(',', '.');
  const n = Number.parseFloat(normalized);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

/** Converte centavos para string com vírgula (edição em formulário). */
export function centsToInput(cents) {
  if (!Number.isFinite(cents)) return '';
  return (cents / 100).toFixed(2).replace('.', ',');
}

/** Lucro unitário em centavos (preço − custo). Null se custo desconhecido. */
export function unitProfitCents(priceCents, costCents) {
  if (!Number.isFinite(costCents) || costCents <= 0) return null;
  return (Number(priceCents) || 0) - costCents;
}

/** Margem de lucro (%). Null se custo/preço inválidos. */
export function profitMarginPct(priceCents, costCents) {
  const price = Number(priceCents) || 0;
  if (!Number.isFinite(costCents) || costCents <= 0 || price <= 0) return null;
  return Math.round(((price - costCents) / price) * 100);
}

// ─── Opções do produto (tamanho, cor), preço e estoque ─────────────────────

/** Opções com nome, cada uma com `id` (as gravadas sem id usam a posição). */
export function productVariants(product) {
  return (product?.variants || [])
    .map((v, i) => ({ ...v, id: v.id || `v${i}`, label: String(v.label || '').trim() }))
    .filter((v) => v.label);
}

/** Preço da opção escolhida, ou o do produto. */
export function priceOf(product, variant) {
  return Number.isFinite(variant?.price_cents) ? variant.price_cents : product?.price_cents || 0;
}

/** Quantos dá para vender. `Infinity` quando o abrigo não conta o estoque. */
export function stockOf(product, variant) {
  if (!product?.track_stock) return Infinity;
  if (variant) return Number.isFinite(variant.stock_quantity) ? variant.stock_quantity : product.stock_quantity || 0;
  const variants = productVariants(product);
  if (!variants.length) return product.stock_quantity || 0;
  const own = variants.filter((v) => Number.isFinite(v.stock_quantity));
  return own.reduce((sum, v) => sum + v.stock_quantity, own.length < variants.length ? product.stock_quantity || 0 : 0);
}

export const isInStock = (product, variant) => Boolean(product) && stockOf(product, variant) > 0;

/** "R$ 30,00", ou "A partir de R$ 30,00" quando as opções têm preços diferentes. */
export function priceLabel(product) {
  const prices = productVariants(product).map((v) => priceOf(product, v));
  if (!prices.length) return formatBRL(priceOf(product));
  const min = Math.min(...prices);
  return min === Math.max(...prices) ? formatBRL(min) : `A partir de ${formatBRL(min)}`;
}

/** Nota média de avaliações e contagem. */
export function ratingSummary(reviews = []) {
  const list = Array.isArray(reviews) ? reviews : [];
  if (list.length === 0) return { average: 0, count: 0 };
  const sum = list.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
  return { average: Math.round((sum / list.length) * 10) / 10, count: list.length };
}

// ─── Utilidades ──────────────────────────────────────────────────────────

let _seq = 0;
/** Gera um id curto para itens embutidos (fornecedor, item de pedido). */
export function genId(prefix = 'id') {
  _seq = (_seq + 1) % 100000;
  return `${prefix}_${Date.now().toString(36)}_${_seq.toString(36)}`;
}

// ─── Schemas (zod) ─────────────────────────────────────────────────────────

const centsSchema = z.number().int().min(0).max(1_000_000_00); // até R$ 1.000.000

export const mediaItemSchema = z.object({
  url: z.string().url(),
  path: z.string().optional(),
  type: z.enum([MEDIA_TYPE.IMAGE, MEDIA_TYPE.VIDEO]).default(MEDIA_TYPE.IMAGE),
  name: z.string().max(200).optional(),
});

export const supplierSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, 'Nome do fornecedor é obrigatório').max(160),
  contact: z.string().trim().max(200).optional(),
  lead_time_days: z.number().int().min(0).max(3650).optional(),
  unit_cost_cents: centsSchema.optional(),
  notes: z.string().trim().max(500).optional(),
});

/** Opção do produto (tamanho, cor). Preço e estoque próprios são opcionais: sem eles, valem os do produto. */
export const variantSchema = z.object({
  id: z.string().trim().max(60).optional(),
  label: z.string().trim().min(1, 'Dê um nome a cada opção').max(80),
  price_cents: centsSchema.optional(),
  stock_quantity: z.number().int().min(0).max(1_000_000).optional(),
});

/** Campos comuns de produto (create/edit compartilham). */
const productBase = {
  name: z.string().trim().min(2, 'Dê um nome ao produto').max(160),
  description: z.string().trim().max(4000).optional().default(''),
  details: z.string().trim().max(4000).optional().default(''),
  material: z.string().trim().max(300).optional().default(''),
  category: z.enum(PRODUCT_CATEGORY_ORDER).default(PRODUCT_CATEGORY.OTHER),
  price_cents: centsSchema.min(1, 'Informe o preço'),
  compare_at_price_cents: centsSchema.optional(),
  // Gestão (privado):
  cost_cents: centsSchema.optional(),
  suppliers: z.array(supplierSchema).max(30).optional().default([]),
  internal_notes: z.string().trim().max(2000).optional().default(''),
  // Estoque:
  track_stock: z.boolean().optional().default(true),
  stock_quantity: z.number().int().min(0).max(1_000_000).optional().default(0),
  // Entrega / frete:
  delivery_methods: z.array(z.enum(DELIVERY_METHOD_ORDER)).max(4).optional().default([]),
  shipping_cost_cents: centsSchema.optional(),
  lead_time_days: z.number().int().min(0).max(3650).optional(),
  // Mídia:
  images: z.array(mediaItemSchema).max(12, 'Até 12 fotos por produto').optional().default([]),
  videos: z.array(mediaItemSchema).max(4, 'Até 4 vídeos por produto').optional().default([]),
  variants: z.array(variantSchema).max(30).optional().default([]),
  status: z.enum(Object.values(PRODUCT_STATUS)).optional().default(PRODUCT_STATUS.ACTIVE),
};

export const productCreateSchema = z.object(productBase);
export const productEditSchema = z.object(productBase).partial();

/** Configurações da loja do abrigo. */
export const storeSettingsSchema = z.object({
  enabled: z.boolean().optional().default(false),
  public_visible: z.boolean().optional().default(false),
  headline: z.string().trim().max(160).optional().default(''),
  about: z.string().trim().max(2000).optional().default(''),
  // Pagamento (off-platform):
  accepts_pix: z.boolean().optional().default(false),
  pix_key: z.string().trim().max(200).optional().default(''),
  pix_name: z.string().trim().max(160).optional().default(''),
  accepts_to_arrange: z.boolean().optional().default(true),
  external_checkout_url: z.string().trim().url('O link de pagamento precisa começar com https://').max(500).optional().or(z.literal('')),
  accepts_cash_on_pickup: z.boolean().optional().default(false),
  // Políticas / contato:
  shipping_policy: z.string().trim().max(2000).optional().default(''),
  return_policy: z.string().trim().max(2000).optional().default(''),
  contact_whatsapp: z.string().trim().max(40).optional().default(''),
  contact_email: z.string().trim().max(160).optional().default(''),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1, 'Escolha de 1 a 5 estrelas').max(5),
  comment: z.string().trim().max(2000).optional().default(''),
});

export const questionSchema = z.object({
  question: z.string().trim().min(3, 'Escreva sua pergunta').max(1000),
});

export const answerSchema = z.object({
  answer: z.string().trim().min(1, 'Escreva a resposta').max(2000),
});

export const orderItemSchema = z.object({
  product_id: z.string().min(1),
  name: z.string().min(1),
  price_cents: centsSchema,
  qty: z.number().int().min(1).max(999).default(1),
  image_url: z.string().url().optional(),
  variant_id: z.string().max(60).optional(),
  variant_label: z.string().max(120).optional(),
});

export const orderCreateSchema = z.object({
  items: z.array(orderItemSchema).min(1, 'Adicione ao menos um produto').max(60, 'Até 60 produtos por pedido'),
  buyer_name: z.string().trim().min(2, 'Informe seu nome').max(160),
  contact: z.string().trim().min(3, 'Informe um WhatsApp ou e-mail').max(200),
  message: z.string().trim().max(1000).optional().default(''),
  payment_method: z.enum(Object.values(PAYMENT_METHOD)).optional(),
  delivery_method: z.enum(DELIVERY_METHOD_ORDER).optional(),
  shipping_address: z.string().trim().max(500).optional().default(''),
  shipping_cents: centsSchema.optional(), // sem valor: o abrigo diz ao confirmar
  // Como estava na hora da compra: a lista de pedidos não relê o abrigo.
  shelter_name: z.string().trim().max(160).optional(),
}).refine((o) => !needsAddress(o.delivery_method) || o.shipping_address, 'Informe o endereço de entrega');

/** Dados do envio, em `fulfillment` no pedido. */
export const orderFulfillmentSchema = z.object({
  carrier: z.string().trim().max(120).optional().default(''),
  tracking_code: z.string().trim().max(120).optional().default(''),
  tracking_url: z.union([z.string().trim().url('O link de rastreio precisa começar com https://').max(500), z.literal('')]).optional().default(''),
  estimated_delivery: z.string().trim().max(40).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

/** Divide o payload de produto em { publicData, privateData }. */
export function splitProductData(data) {
  const publicData = {};
  const privateData = {};
  for (const [k, v] of Object.entries(data || {})) {
    if (PRODUCT_PRIVATE_FIELDS.includes(k)) privateData[k] = v;
    else publicData[k] = v;
  }
  return { publicData, privateData };
}
