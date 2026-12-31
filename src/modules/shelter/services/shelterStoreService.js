/**
 * @fileoverview Loja do abrigo: produtos, configurações, pedidos, perguntas,
 * avaliações e o Mercado (todas as lojas juntas).
 *
 *   clubs/{clubId}/store_settings/main              configuração (público)
 *   clubs/{clubId}/store_products/{id}              produto (público)
 *   clubs/{clubId}/store_products/{id}/private/main custo e fornecedores (equipe)
 *   clubs/{clubId}/store_products/{id}/reviews/{uid}  uma avaliação por pessoa que recebeu
 *   clubs/{clubId}/store_products/{id}/questions/{id} pergunta e resposta
 *   clubs/{clubId}/store_orders/{id}                pedido (quem comprou e a equipe)
 *
 * O Firestore recusa `undefined`: o que é opcional passa por `stripUndefined`.
 */
import {
  collection, collectionGroup, doc, getDoc, getDocs, setDoc, addDoc,
  updateDoc, deleteDoc, query, where, orderBy, limit as fbLimit,
  runTransaction, serverTimestamp, writeBatch, deleteField,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { createAuditLog } from '@/core/services/auditService';
import { createNotification, notifyUsers } from '@/core/services/notificationService';
import { getClub } from '@/modules/organizations/services/clubService';
import { listClubStaffIds } from '@/modules/organizations/services/clubStaffService';
import { CLUB_PERMISSION } from '@/modules/organizations/domain/constants';
import {
  DELIVERY_METHOD, PRODUCT_STATUS, ORDER_STATUS, orderHoldsStock, orderStatusLabel, stockAfterOrder,
  productCreateSchema, productEditSchema, storeSettingsSchema, orderFulfillmentSchema,
  reviewSchema, questionSchema, answerSchema, orderCreateSchema,
  splitProductData, genId,
} from '@/modules/shelter/domain/store/products';
import { cartToOrderPayloads, refreshCartItem } from '@/modules/shelter/domain/store/storeCart';

const CLUBS = 'clubs';
const SETTINGS = 'store_settings';
const PRODUCTS = 'store_products';
const ORDERS = 'store_orders';
const PRIVATE = 'private';
const REVIEWS = 'reviews';
const QUESTIONS = 'questions';

function settingsRef(clubId) { return doc(db, CLUBS, clubId, SETTINGS, 'main'); }
function productsCol(clubId) { return collection(db, CLUBS, clubId, PRODUCTS); }
function productRef(clubId, id) { return doc(db, CLUBS, clubId, PRODUCTS, id); }
function productPrivateRef(clubId, id) { return doc(db, CLUBS, clubId, PRODUCTS, id, PRIVATE, 'main'); }
function reviewsCol(clubId, id) { return collection(db, CLUBS, clubId, PRODUCTS, id, REVIEWS); }
function questionsCol(clubId, id) { return collection(db, CLUBS, clubId, PRODUCTS, id, QUESTIONS); }
function ordersCol(clubId) { return collection(db, CLUBS, clubId, ORDERS); }
function orderRef(clubId, id) { return doc(db, CLUBS, clubId, ORDERS, id); }

/** Tira o que está `undefined`, também dentro de listas (opção sem preço próprio, fornecedor sem contato). */
function stripUndefined(value) {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (value?.constructor !== Object) return value; // texto, número ou serverTimestamp()
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => [k, stripUndefined(v)]));
}

/** Valida e, se algo faltar, fala a primeira coisa a corrigir. */
function parse(schema, payload) {
  const result = schema.safeParse(payload);
  if (!result.success) throw new Error(result.error.issues[0].message);
  return result.data;
}

const actorName = (actor, fallback) => actor?.name || actor?.displayName || fallback;

/** Avisa quem cuida da loja (a mesma permissão das regras: animais). */
async function notifyStore(clubId, view, title, message, actor) {
  await notifyUsers(await listClubStaffIds(clubId, CLUB_PERMISSION.ANIMALS), {
    title, message, link: `/organizacoes/${clubId}/admin?tab=store&loja=${view}`, actor,
  });
}

// ─── Configurações da loja ──────────────────────────────────────────────────

export async function getStoreSettings(clubId) {
  if (!db || !clubId) return null;
  const snap = await getDoc(settingsRef(clubId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveStoreSettings(clubId, actor, payload) {
  if (!db) return null;
  if (!clubId) throw new Error('clubId é obrigatório');
  const parsed = parse(storeSettingsSchema, payload);
  const data = stripUndefined({
    ...parsed,
    shelter_club_id: clubId,
    updated_at: serverTimestamp(),
    updated_by_uid: actor?.uid || null,
    updated_by_name: actorName(actor, 'Equipe do abrigo'),
  });
  await setDoc(settingsRef(clubId), data, { merge: true });
  createAuditLog({ action: 'store_settings_saved', clubId, uid: actor?.uid, metadata: { enabled: parsed.enabled, public_visible: parsed.public_visible } }).catch(() => {});
  return getStoreSettings(clubId);
}

// ─── Produtos ────────────────────────────────────────────────────────────

export async function listProducts(clubId) {
  if (!db || !clubId) return [];
  const q = query(productsCol(clubId), orderBy('created_at', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Produtos públicos (ativos) de UM abrigo — para a vitrine pública. */
export async function listPublicProducts(clubId) {
  if (!db || !clubId) return [];
  const q = query(
    productsCol(clubId),
    where('status', '==', PRODUCT_STATUS.ACTIVE),
    orderBy('created_at', 'desc'),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Produto com custo e fornecedores, que só a equipe lê. */
export async function getProductForEdit(clubId, id) {
  const [product, priv] = await Promise.all([getDoc(productRef(clubId, id)), getDoc(productPrivateRef(clubId, id))]);
  if (!product.exists()) throw new Error('Este produto não existe mais.');
  return { id: product.id, ...product.data(), ...priv.data() };
}

export async function createProduct(clubId, actor, payload) {
  if (!db) return { id: 'mock-product-id' };
  const { publicData, privateData } = splitProductData(parse(productCreateSchema, payload));
  const now = serverTimestamp();
  const ref = doc(productsCol(clubId));
  const batch = writeBatch(db);
  batch.set(ref, stripUndefined({
    ...publicData,
    shelter_club_id: clubId,
    created_by_uid: actor.uid,
    created_by_name: actorName(actor, 'Equipe do abrigo'),
    created_at: now,
    updated_at: now,
  }));
  batch.set(productPrivateRef(clubId, ref.id), stripUndefined({ ...privateData, shelter_club_id: clubId, updated_at: now }));
  await batch.commit();
  createAuditLog({ action: 'store_product_created', clubId, uid: actor.uid, metadata: { productId: ref.id, name: publicData.name } }).catch(() => {});
  return { id: ref.id };
}

/** Campo que a pessoa esvaziou sai do documento, em vez de ficar com o valor antigo. */
const clearEmpty = (data) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === undefined ? deleteField() : stripUndefined(v)]));

export async function updateProduct(clubId, id, actor, updates) {
  if (!db) return;
  const { publicData, privateData } = splitProductData(parse(productEditSchema, updates));
  const batch = writeBatch(db);
  batch.update(productRef(clubId, id), { ...clearEmpty(publicData), updated_at: serverTimestamp() });
  batch.set(productPrivateRef(clubId, id), {
    ...clearEmpty(privateData), shelter_club_id: clubId, updated_at: serverTimestamp(),
  }, { merge: true });
  await batch.commit();
  createAuditLog({ action: 'store_product_updated', clubId, uid: actor?.uid, metadata: { productId: id } }).catch(() => {});
}

/** Põe à venda ou tira da loja. */
export async function setProductStatus(clubId, id, actor, status) {
  if (!db) return;
  if (!Object.values(PRODUCT_STATUS).includes(status)) throw new Error('Situação desconhecida.');
  await updateDoc(productRef(clubId, id), { status, updated_at: serverTimestamp() });
  createAuditLog({ action: 'store_product_status', clubId, uid: actor?.uid, metadata: { productId: id, status } }).catch(() => {});
}

/** Apaga o produto com as perguntas e avaliações. Pedidos antigos guardam o nome e o preço. */
export async function deleteProduct(clubId, id, actor) {
  if (!db) return;
  const batch = writeBatch(db);
  for (const col of [reviewsCol(clubId, id), questionsCol(clubId, id)]) {
    (await getDocs(col)).docs.forEach((d) => batch.delete(d.ref));
  }
  batch.delete(productPrivateRef(clubId, id));
  batch.delete(productRef(clubId, id));
  await batch.commit();
  createAuditLog({ action: 'store_product_deleted', clubId, uid: actor?.uid, metadata: { productId: id } }).catch(() => {});
}

// ─── Avaliações ──────────────────────────────────────────────────────────

export async function listReviews(clubId, productId) {
  if (!db || !clubId || !productId) return [];
  const q = query(reviewsCol(clubId, productId), orderBy('created_at', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** A avaliação que a pessoa já deu a este produto, para poder mudar. */
export async function getMyReview(clubId, productId, uid) {
  if (!db || !clubId || !productId || !uid) return null;
  const snap = await getDoc(doc(reviewsCol(clubId, productId), uid));
  return snap.exists() ? snap.data() : null;
}

/** Uma por pessoa, e só de quem recebeu o pedido (`orderId`). Avaliar de novo troca a anterior. */
export async function saveReview(clubId, productId, orderId, actor, payload) {
  if (!db) return;
  const parsed = parse(reviewSchema, payload);
  await setDoc(doc(reviewsCol(clubId, productId), actor.uid), {
    shelter_club_id: clubId,
    product_id: productId,
    order_id: orderId,
    rating: parsed.rating,
    comment: parsed.comment,
    author_uid: actor.uid,
    author_name: actorName(actor, 'Participante'),
    created_at: serverTimestamp(),
  });
}

// ─── Perguntas e respostas ─────────────────────────────────────────────────

export async function listQuestions(clubId, productId) {
  if (!db || !clubId || !productId) return [];
  const q = query(questionsCol(clubId, productId), orderBy('created_at', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Perguntas de todos os produtos, sem resposta primeiro.
 * ponytail: uma leitura por produto; loja com centenas deles pede índice de grupo.
 */
export async function listStoreQuestions(clubId) {
  const products = await listProducts(clubId);
  const lists = await Promise.all(products.map(async (product) => (await listQuestions(clubId, product.id))
    .map((q) => ({ ...q, product_id: product.id, product_name: product.name }))));
  const at = (q) => q.created_at?.seconds || 0;
  return lists.flat().sort((a, b) => Boolean(a.answer) - Boolean(b.answer) || at(b) - at(a));
}

export async function askQuestion(clubId, productId, actor, payload) {
  if (!db) return { id: 'mock-question' };
  if (!actor?.uid) throw new Error('É preciso estar autenticado para perguntar');
  const parsed = parse(questionSchema, payload);
  const ref = await addDoc(questionsCol(clubId, productId), stripUndefined({
    shelter_club_id: clubId,
    product_id: productId,
    question: parsed.question,
    answer: null,
    author_uid: actor.uid,
    author_name: actorName(actor, 'Participante'),
    answered_by_uid: null,
    answered_by_name: null,
    answered_at: null,
    created_at: serverTimestamp(),
  }));
  notifyStore(clubId, 'questions', 'Pergunta sobre um produto', parsed.question, actor)
    .catch((err) => logger.warn('[shelterStoreService] aviso de pergunta', err));
  return { id: ref.id };
}

/** Responde e avisa quem perguntou. */
export async function answerQuestion(clubId, question, actor, payload) {
  if (!db) return;
  const parsed = parse(answerSchema, payload);
  await updateDoc(doc(questionsCol(clubId, question.product_id), question.id), {
    answer: parsed.answer,
    answered_by_uid: actor?.uid || null,
    answered_by_name: actorName(actor, 'Equipe do abrigo'),
    answered_at: serverTimestamp(),
  });
  if (question.author_uid) {
    await createNotification({
      userId: question.author_uid, title: 'O abrigo respondeu sua pergunta', message: parsed.answer,
      link: `/organizacoes/${clubId}?tab=store&produto=${question.product_id}`, actor,
    });
  }
}

export async function deleteQuestion(clubId, productId, questionId) {
  if (!db) return;
  await deleteDoc(doc(db, CLUBS, clubId, PRODUCTS, productId, QUESTIONS, questionId));
}

// ─── Pedidos (o pagamento é direto com o abrigo) ───────────────────────────

export async function listOrders(clubId) {
  if (!db || !clubId) return [];
  const snap = await getDocs(query(ordersCol(clubId), orderBy('created_at', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Tudo que a pessoa pediu, em qualquer abrigo. */
export async function listMyOrders(uid) {
  if (!db || !uid) return [];
  const snap = await getDocs(query(collectionGroup(db, ORDERS), where('buyer_uid', '==', uid), orderBy('created_at', 'desc')));
  return snap.docs.map((d) => ({ id: d.id, club_id: d.ref.parent.parent.id, ...d.data() }));
}

const logEntry = (type, actor, fallback, message) => ({
  id: genId('act'), type, at: new Date().toISOString(), by_name: actorName(actor, fallback), message,
});

export async function createOrder(clubId, actor, payload) {
  if (!db) return { id: 'mock-order' };
  if (!actor?.uid) throw new Error('Entre na sua conta para comprar.');
  const parsed = parse(orderCreateSchema, payload);
  const total = parsed.items.reduce((sum, it) => sum + it.price_cents * it.qty, parsed.shipping_cents || 0);
  const now = serverTimestamp();
  const ref = await addDoc(ordersCol(clubId), stripUndefined({
    ...parsed,
    shelter_club_id: clubId,
    product_ids: [...new Set(parsed.items.map((it) => it.product_id))],
    total_cents: total,
    status: ORDER_STATUS.PENDING,
    buyer_uid: actor.uid,
    activity: [logEntry('created', actor, 'Quem comprou', 'Pedido enviado')],
    created_at: now,
    updated_at: now,
  }));
  createAuditLog({ action: 'store_order_created', clubId, uid: actor.uid, metadata: { orderId: ref.id, total_cents: total } }).catch(() => {});
  notifyStore(clubId, 'orders', 'Novo pedido na loja', `${parsed.buyer_name} pediu ${parsed.items.map((it) => `${it.qty}x ${it.name}`).join(', ')}.`, actor)
    .catch((err) => logger.warn('[shelterStoreService] aviso de pedido', err));
  return { id: ref.id };
}

/** Relê cada produto do carrinho: `{ cart, changes }`, com o que mudou desde que a pessoa escolheu. */
export async function refreshCart(cart) {
  const products = await Promise.all(cart.items.map(async (it) => {
    try {
      const snap = await getDoc(productRef(it.club_id, it.product_id));
      return snap.exists() ? { id: snap.id, ...snap.data() } : null;
    } catch (err) {
      if (err.code === 'permission-denied') return null; // pausado ou arquivado: só a equipe lê
      throw err;
    }
  }));
  const lines = cart.items.map((it, i) => refreshCartItem(it, products[i]));
  return { cart: { items: lines.map((l) => l.item).filter(Boolean) }, changes: lines.map((l) => l.change).filter(Boolean) };
}

/**
 * Um pedido por abrigo. Se algum preço, estoque ou entrega mudou, não envia
 * nada: devolve o carrinho novo e as mudanças, para a pessoa conferir antes.
 */
export async function createOrdersFromCart(actor, cart, { buyer, choices }) {
  const fresh = await refreshCart(cart);
  if (fresh.changes.length) return { ...fresh, orders: [] };
  const orders = [];
  for (const { club_id, club_name, payload } of cartToOrderPayloads(fresh.cart, buyer, choices)) {
    try {
      const { id } = await createOrder(club_id, actor, payload);
      orders.push({ club_id, club_name, id, payload });
    } catch (err) {
      logger.error('[shelterStoreService] pedido recusado', err);
      orders.push({
        club_id, club_name, payload,
        error: err.code === 'permission-denied' ? 'Esta loja não está recebendo pedidos agora.' : err.message,
      });
    }
  }
  return { ...fresh, orders };
}

/** Quem comprou desiste enquanto o abrigo não confirmou. O estoque ainda não tinha saído. */
export async function cancelMyOrder(order, actor) {
  if (!db) return;
  await updateDoc(orderRef(order.club_id, order.id), { status: ORDER_STATUS.CANCELLED, updated_at: serverTimestamp() });
  notifyStore(order.club_id, 'orders', 'Pedido cancelado', `${order.buyer_name} desistiu do pedido.`, actor)
    .catch((err) => logger.warn('[shelterStoreService] aviso de desistência', err));
}

/** Aviso a quem comprou, a cada passo: `[título, texto]`. */
function buyerNotice(status, delivery) {
  const pickup = delivery === DELIVERY_METHOD.PICKUP;
  return {
    [ORDER_STATUS.CONFIRMED]: ['Pedido confirmado', 'confirmou seu pedido. Veja como pagar.'],
    [ORDER_STATUS.PAID]: ['Pagamento recebido', 'recebeu o pagamento do seu pedido.'],
    [ORDER_STATUS.SHIPPED]: pickup ? ['Pedido pronto', 'separou seu pedido. Já pode buscar.'] : ['Pedido a caminho', 'enviou seu pedido.'],
    [ORDER_STATUS.DELIVERED]: ['Pedido concluído', 'concluiu seu pedido. Conte o que achou.'],
    [ORDER_STATUS.CANCELLED]: ['Pedido cancelado', 'cancelou seu pedido.'],
  }[status];
}

/**
 * Muda a situação do pedido. Ao confirmar, tira os itens do estoque; ao
 * cancelar (ou voltar para "esperando"), devolve o que tirou (`stock_applied`).
 * `shippingCents`: frete que faltava combinar, somado ao total.
 */
export async function setOrderStatus(clubId, orderId, actor, status, shippingCents) {
  if (!db) return;
  if (!Object.values(ORDER_STATUS).includes(status)) throw new Error('Situação desconhecida.');
  const order = await runTransaction(db, async (tx) => {
    const snap = await tx.get(orderRef(clubId, orderId));
    if (!snap.exists()) throw new Error('Pedido não encontrado.');
    const current = snap.data();
    const holds = orderHoldsStock(status);
    const take = holds && current.status === ORDER_STATUS.PENDING && !current.stock_applied;
    const giveBack = !holds && current.stock_applied;
    const patch = {
      status,
      updated_at: serverTimestamp(),
      activity: [
        ...(Array.isArray(current.activity) ? current.activity : []),
        logEntry('status', actor, 'Equipe do abrigo', orderStatusLabel(status, current.delivery_method)),
      ],
    };
    if (Number.isFinite(shippingCents)) {
      patch.shipping_cents = shippingCents;
      patch.total_cents = current.total_cents - (current.shipping_cents || 0) + shippingCents;
    }
    if (take || giveBack) {
      const items = current.items || [];
      const ids = [...new Set(items.map((it) => it.product_id).filter(Boolean))];
      const products = await Promise.all(ids.map((id) => tx.get(productRef(clubId, id))));
      products.forEach((p) => {
        if (!p.exists()) return;
        const change = stockAfterOrder(p.data(), items.filter((it) => it.product_id === p.id), take ? -1 : 1);
        if (change && Object.keys(change).length) tx.update(productRef(clubId, p.id), change);
      });
      patch.stock_applied = Boolean(take);
    }
    tx.update(orderRef(clubId, orderId), patch);
    return current;
  });
  createAuditLog({ action: 'store_order_status', clubId, uid: actor?.uid, metadata: { orderId, status } }).catch(() => {});
  const notice = buyerNotice(status, order.delivery_method);
  if (notice && order.status !== status && order.buyer_uid) {
    createNotification({
      userId: order.buyer_uid, title: notice[0], message: `${order.shelter_name || 'O abrigo'} ${notice[1]}`, link: '/meus-pedidos', actor,
    }).catch((err) => logger.warn('[shelterStoreService] aviso ao comprador', err));
  }
}

/** Transportadora, rastreio e previsão. Com `markShipped`, avança o pedido e avisa quem comprou. */
export async function setOrderFulfillment(clubId, orderId, actor, fulfillment, { markShipped = false } = {}) {
  if (!db) return;
  await updateDoc(orderRef(clubId, orderId), {
    fulfillment: parse(orderFulfillmentSchema, fulfillment),
    updated_at: serverTimestamp(),
  });
  if (markShipped) await setOrderStatus(clubId, orderId, actor, ORDER_STATUS.SHIPPED);
}

// ─── Mercado: todas as lojas publicadas ────────────────────────────────────

/** Produtos à venda com `shelter_name`, `city`, `state` e a configuração da loja (`settings`). */
export async function listMarket({ max = 200 } = {}) {
  if (!db) return [];
  const snap = await getDocs(query(
    collectionGroup(db, PRODUCTS),
    where('status', '==', PRODUCT_STATUS.ACTIVE),
    orderBy('created_at', 'desc'),
    fbLimit(max),
  ));
  const products = snap.docs.map((d) => ({ id: d.id, club_id: d.ref.parent.parent.id, ...d.data() }));
  const stores = new Map(await Promise.all([...new Set(products.map((p) => p.club_id))].map(async (id) => {
    const [club, settings] = await Promise.all([getClub(id).catch(() => null), getStoreSettings(id).catch(() => null)]);
    return [id, { club, settings }];
  })));
  return products
    .map((p) => ({ product: p, ...stores.get(p.club_id) }))
    .filter(({ club, settings }) => club && settings?.enabled && settings.public_visible)
    .map(({ product, club, settings }) => ({
      ...product, settings, shelter_name: club.name || 'Abrigo', city: club.city || '', state: club.state || '',
    }));
}
