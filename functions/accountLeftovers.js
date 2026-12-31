/**
 * Completa a exclusão de conta no que só o servidor alcança. O app
 * (`deleteAccountService`) já apaga o perfil e o nome no resto; as regras não
 * deixam a pessoa mexer em pedido da loja, avaliação, pergunta e comprovante.
 *
 * Tira o nome e o contato, sem apagar documento: valores e situação são as
 * contas do abrigo. Pedido em andamento espera terminar, porque o abrigo ainda
 * precisa do contato para entregar. Os arquivos enviados ficam.
 *
 * Desligado sem `account_leftovers_v1` em `platform_config/feature_flags`.
 */
'use strict';

const { FieldValue } = require('firebase-admin/firestore');
const { getServerFlags } = require('./serverFlags');

const RUN_HOUR_UTC = 7; // 4h em Brasília
const NAME = '[conta excluída]'; // igual a ANONYMIZED_NAME no app
const CLOSED = ['delivered', 'cancelled'];

/** @returns {Promise<boolean>} se não sobrou nada para depois */
async function cleanAccount(db, uid) {
  const [orders, questions, receipts] = await Promise.all([
    // A ordenação usa o índice de "Meus pedidos".
    db.collectionGroup('store_orders').where('buyer_uid', '==', uid).orderBy('created_at', 'desc').get(),
    db.collectionGroup('questions').where('author_uid', '==', uid).get(),
    db.collection('club_donation_receipts').where('user_id', '==', uid).get(),
  ]);
  const writer = db.bulkWriter();
  const failures = [];
  const write = (ref, data) => writer.update(ref, data).catch((err) => failures.push(err));

  const closed = orders.docs.filter((d) => CLOSED.includes(d.data().status));
  closed.forEach((d) => write(d.ref, { buyer_name: NAME, contact: '', message: '', shipping_address: '' }));
  questions.docs.forEach((d) => write(d.ref, { author_name: NAME }));
  receipts.docs.forEach((d) => write(d.ref, { user_name: NAME, user_photo: '' }));

  // Só avalia quem recebeu o pedido, e o id da avaliação é o da pessoa.
  const products = new Set(orders.docs.flatMap((d) => (d.data().product_ids || [])
    .map((id) => `${d.ref.path.split('/').slice(0, 2).join('/')}/store_products/${id}`)));
  for (const path of products) {
    const review = await db.doc(`${path}/reviews/${uid}`).get();
    if (review.exists) write(review.ref, { author_name: NAME });
  }

  await writer.close();
  if (failures.length > 0) throw failures[0];
  return closed.length === orders.docs.length;
}

async function runAccountLeftovers({ db, logger, now = new Date() }) {
  if (now.getUTCHours() !== RUN_HOUR_UTC) return;
  if ((await getServerFlags(db)).account_leftovers_v1 !== true) return;
  // ponytail: relê todas as contas excluídas por dia; com milhares, marcar as pendentes.
  const accounts = (await db.collection('users').where('deleted', '==', true).get()).docs
    .filter((d) => !d.data().leftovers_cleaned_at);
  for (const account of accounts) {
    try {
      if (await cleanAccount(db, account.id)) {
        await account.ref.update({ leftovers_cleaned_at: FieldValue.serverTimestamp() });
      }
    } catch (err) {
      logger.error('accountLeftovers', { uid: account.id, err: String(err) });
    }
  }
}

module.exports = { runAccountLeftovers };
