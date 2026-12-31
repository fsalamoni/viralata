/**
 * Loja do abrigo (`store_*`) contra o firestore.rules de verdade. Os payloads
 * espelham `shelterStoreService.js`. Precisa do emulador do Firestore:
 *
 *   npx firebase emulators:exec --only firestore --project demo-viralata \
 *     "node tests/security/store.emulator.mjs"
 */
import { addDoc, collection, deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { as, finish, no, ok } from './emulator.mjs';

const root = as('root');
const [dona, ana, bia] = ['dona', 'ana', 'bia'].map(as);
for (const u of ['dona', 'ana', 'bia']) await setDoc(doc(root, `users/${u}`), { role: 'user' });
await setDoc(doc(root, 'clubs/s1'), { id: 's1', created_by: 'dona', member_count: 1 });

const settings = (db) => doc(db, 'clubs/s1/store_settings/main');
const product = (db, id = 'p1') => doc(db, `clubs/s1/store_products/${id}`);
const orderDoc = (db, id) => doc(db, `clubs/s1/store_orders/${id}`);
const order = (uid, more = {}) => ({
  items: [{ product_id: 'p1', name: 'Camiseta', price_cents: 4500, qty: 1 }], product_ids: ['p1'], total_cents: 4500,
  buyer_uid: uid, buyer_name: uid, contact: 'x@example.org', message: '', payment_method: 'pix', delivery_method: 'shipping', shipping_address: 'Rua 1',
  shelter_name: 'Abrigo', shelter_club_id: 's1', status: 'pending', activity: [], created_at: serverTimestamp(), updated_at: serverTimestamp(), ...more,
});
const question = (uid, more = {}) => ({
  shelter_club_id: 's1', product_id: 'p1', question: 'Tem GG?', author_uid: uid, author_name: uid,
  answer: null, answered_by_uid: null, answered_by_name: null, answered_at: null, created_at: serverTimestamp(), ...more,
});
const review = (uid, orderId, more = {}) => ({
  shelter_club_id: 's1', product_id: 'p1', order_id: orderId, rating: 5, comment: '', author_uid: uid, author_name: uid, created_at: serverTimestamp(), ...more,
});
const now = { updated_at: serverTimestamp() };

console.log('== loja fechada');
await ok('equipe abre a loja', () => setDoc(settings(dona), { enabled: true, public_visible: false }));
await ok('equipe cadastra produto', () => setDoc(product(dona), { name: 'Camiseta', status: 'active', price_cents: 4500 }));
await ok('equipe guarda o custo', () => setDoc(doc(dona, 'clubs/s1/store_products/p1/private/main'), { cost_cents: 2000 }));
await no('público lê o custo', () => getDoc(doc(ana, 'clubs/s1/store_products/p1/private/main')));
await no('pedido em loja não publicada', () => setDoc(orderDoc(ana, 'o0'), order('ana')));
await no('pergunta em loja não publicada', () => addDoc(collection(product(ana), 'questions'), question('ana')));
await no('outra pessoa publica a loja', () => updateDoc(settings(ana), { public_visible: true }));
await ok('equipe publica', () => updateDoc(settings(dona), { public_visible: true }));

console.log('== pedido');
await ok('comprar', () => setDoc(orderDoc(ana, 'o1'), order('ana')));
await no('nascer já pago', () => setDoc(orderDoc(ana, 'o2'), order('ana', { status: 'paid' })));
await no('nascer com campo da equipe', () => setDoc(orderDoc(ana, 'o2'), order('ana', { stock_applied: true })));
await no('comprar em nome de outra pessoa', () => setDoc(orderDoc(ana, 'o2'), order('bia')));
await no('pedido vazio', () => setDoc(orderDoc(ana, 'o2'), order('ana', { items: [] })));
await no('outra pessoa lê o pedido', () => getDoc(orderDoc(bia, 'o1')));
await no('quem comprou se dá por pago', () => updateDoc(orderDoc(ana, 'o1'), { status: 'paid', ...now }));
await no('quem comprou muda o total', () => updateDoc(orderDoc(ana, 'o1'), { status: 'cancelled', total_cents: 1, ...now }));
await ok('equipe confirma com o frete', () => updateDoc(orderDoc(dona, 'o1'), { status: 'confirmed', shipping_cents: 1850, total_cents: 6350, stock_applied: true, activity: [{ id: 'a' }], ...now }));
await no('equipe cobra mais do que produtos e frete', () => updateDoc(orderDoc(dona, 'o1'), { total_cents: 9999, ...now }));
await no('equipe troca o que a pessoa pediu', () => updateDoc(orderDoc(dona, 'o1'), { items: [], ...now }));
await no('quem comprou desiste depois de confirmado', () => updateDoc(orderDoc(ana, 'o1'), { status: 'cancelled', ...now }));
await ok('equipe registra o envio', () => updateDoc(orderDoc(dona, 'o1'), { fulfillment: { carrier: 'Correios' }, status: 'shipped', ...now }));
await ok('comprar de novo', () => setDoc(orderDoc(ana, 'o3'), order('ana')));
await ok('desistir antes de confirmar', () => updateDoc(orderDoc(ana, 'o3'), { status: 'cancelled', ...now }));

console.log('== avaliação');
const mine = (db, uid) => doc(product(db), 'reviews', uid);
await no('avaliar antes de receber', () => setDoc(mine(ana, 'ana'), review('ana', 'o1')));
await ok('equipe entrega', () => updateDoc(orderDoc(dona, 'o1'), { status: 'delivered', ...now }));
await no('avaliar com pedido cancelado', () => setDoc(mine(ana, 'ana'), review('ana', 'o3')));
await no('avaliar com pedido de outra pessoa', () => setDoc(mine(bia, 'bia'), review('bia', 'o1')));
await no('nota fora de 1 a 5', () => setDoc(mine(ana, 'ana'), review('ana', 'o1', { rating: 50 })));
await no('segunda avaliação com outro id', () => setDoc(mine(ana, 'ana2'), review('ana', 'o1')));
await no('avaliar produto que não veio no pedido', () => setDoc(doc(product(ana, 'p2'), 'reviews/ana'), review('ana', 'o1', { product_id: 'p2' })));
await ok('avaliar', () => setDoc(mine(ana, 'ana'), review('ana', 'o1')));
await ok('mudar a avaliação', () => setDoc(mine(ana, 'ana'), review('ana', 'o1', { rating: 3 })));

console.log('== perguntas');
const q1 = (db) => doc(product(db), 'questions/q1');
await ok('perguntar', () => setDoc(q1(ana), question('ana')));
await no('perguntar já com resposta', () => setDoc(doc(product(ana), 'questions/q2'), question('ana', { answer: 'Sim!' })));
await no('quem perguntou responde', () => updateDoc(q1(ana), { answer: 'Sim!' }));
await no('equipe muda a pergunta', () => updateDoc(q1(dona), { question: 'Outra coisa' }));
await ok('equipe responde', () => updateDoc(q1(dona), { answer: 'Só M e G.', answered_by_uid: 'dona', answered_by_name: 'Dona', answered_at: serverTimestamp() }));
await ok('equipe tira o produto da loja', () => updateDoc(product(dona), { status: 'paused' }));
await no('público lê produto fora da loja', () => getDoc(product(ana)));
await ok('quem perguntou apaga', () => deleteDoc(q1(ana)));

finish();
