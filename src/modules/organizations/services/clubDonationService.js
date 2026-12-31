/**
 * Campanhas de doação do abrigo e comprovantes de quem doou.
 *
 *   - `club_donations`          leitura pública; grava quem tem `donations`
 *   - `club_donation_receipts`  lê quem enviou e a equipe com `donations`
 *
 * O dinheiro vai direto para a conta do abrigo. Confirmar uma doação soma no
 * arrecadado e, se a pessoa cuida das contas, lança na prestação de contas.
 */
import {
  collection, deleteDoc, doc, getDocs, increment, orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { createAuditLog } from '@/core/services/auditService';
import { createNotification, notifyUsers } from '@/core/services/notificationService';
import { uploadFile } from '@/core/services/storageService';
import { personName } from '@/core/utils/person';
import { DONATION_TERMS_SHORT_LABEL, DONATION_TERMS_VERSION } from '@/modules/shelter/domain/legal/donationTerms';
import { addDonationEntry, reverseEntry } from '@/modules/shelter/services/shelterLedgerService';
import {
  CAMPAIGN_STATUS, CLUB_COLLECTIONS as COL, CLUB_PERMISSION, RECEIPT_STATUS,
} from '../domain/constants.js';
import { normalizeDonationInput, normalizeReceiptInput } from '../domain/validators.js';
import { listClubStaffIds } from './clubStaffService';

const campaignRef = (id) => doc(db, COL.donations, id);
const receiptRef = (id) => doc(db, COL.donationReceipts, id);
const audit = (action, actor, details) => createAuditLog({ action, actor, details }).catch(() => {});
const newestFirst = (a, b) => (b.created_at_ms || 0) - (a.created_at_ms || 0);
const publicLink = (clubId) => `/organizacoes/${clubId}?tab=donations`;

function requireUser(user) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
}

/* ============================== Campanhas ============================== */

export async function listClubDonations(clubId) {
  const snap = await getDocs(query(collection(db, COL.donations), where('club_id', '==', clubId)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(newestFirst);
}

export async function createClubDonation(clubId, data, user) {
  requireUser(user);
  const { id } = doc(collection(db, COL.donations));
  await setDoc(campaignRef(id), {
    id,
    club_id: clubId,
    ...normalizeDonationInput(data),
    status: CAMPAIGN_STATUS.ACTIVE,
    created_by: user.uid,
    created_at_ms: Date.now(),
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  await audit('club_donation_created', user, { club_id: clubId, donation_id: id });
  return id;
}

/** `raised` só é gravado quando a pessoa o mudou: outra pode ter somado uma doação enquanto isso. */
export async function updateClubDonation(campaign, data, user) {
  const { raised, ...fields } = normalizeDonationInput(data);
  if (raised !== Number(campaign.raised || 0)) fields.raised = raised;
  await updateDoc(campaignRef(campaign.id), { ...fields, updated_at: serverTimestamp() });
  await audit('club_donation_updated', user, { donation_id: campaign.id, fields: Object.keys(fields) });
}

export async function setCampaignEnded(campaignId, ended, user) {
  const status = ended ? CAMPAIGN_STATUS.CONCLUDED : CAMPAIGN_STATUS.ACTIVE;
  await updateDoc(campaignRef(campaignId), { status, updated_at: serverTimestamp() });
  await audit('club_donation_updated', user, { donation_id: campaignId, fields: ['status'] });
}

export async function deleteClubDonation(campaignId, user) {
  await deleteDoc(campaignRef(campaignId));
  await audit('club_donation_deleted', user, { donation_id: campaignId });
}

/* ============================== Doações recebidas ============================== */

/**
 * Registra o que chegou, com ou sem comprovante (dinheiro em mãos, por exemplo).
 * `ledger`: também entra na prestação de contas.
 */
export async function recordDonation(clubId, { campaign, receipt, amount, ledger }, user) {
  requireUser(user);
  if (!(amount > 0)) throw new Error('Informe quanto chegou.');
  await runTransaction(db, async (tx) => {
    const current = receipt && (await tx.get(receiptRef(receipt.id))).data();
    if (receipt && !current) throw new Error('Comprovante não encontrado. Atualize a página.');
    if (current?.status === RECEIPT_STATUS.CONFIRMED) throw new Error('Este comprovante já estava confirmado. Atualize a página.');
    // A campanha pode ter sido excluída depois do envio: a doação vale do mesmo jeito.
    const stored = campaign && (await tx.get(campaignRef(campaign.id))).data();
    const entryId = ledger
      ? addDonationEntry(tx, clubId, { value: amount, note: stored ? `Campanha: ${stored.title}` : 'Campanha de doação', source: 'campaign' }, user)
      : null;
    if (stored) tx.update(campaignRef(campaign.id), { raised: increment(amount), updated_at: serverTimestamp() });
    if (receipt) {
      tx.update(receiptRef(receipt.id), {
        status: RECEIPT_STATUS.CONFIRMED, confirmed_amount: amount, entry_id: entryId, reviewed_by: user.uid, reviewed_at: serverTimestamp(),
      });
    }
  });
  await audit('club_donation_funds_added', user, { club_id: clubId, donation_id: campaign?.id || null, receipt_id: receipt?.id || null, amount });
  if (receipt) {
    await createNotification({
      userId: receipt.user_id, title: 'Doação confirmada', message: `O abrigo recebeu sua doação${campaign ? ` para "${campaign.title}"` : ''}. Obrigado!`, link: publicLink(clubId), actor: user,
    });
  }
}

/** Confirmou por engano: tira do arrecadado, estorna o lançamento e volta para a fila. */
export async function undoDonation(clubId, receipt, user) {
  requireUser(user);
  await runTransaction(db, async (tx) => {
    const current = (await tx.get(receiptRef(receipt.id))).data();
    if (current?.status !== RECEIPT_STATUS.CONFIRMED) throw new Error('Este comprovante não está confirmado. Atualize a página.');
    const campaign = await tx.get(campaignRef(current.donation_id));
    if (current.entry_id) await reverseEntry(tx, clubId, current.entry_id, 'doação confirmada por engano', user);
    if (campaign.exists() && current.confirmed_amount) {
      tx.update(campaign.ref, { raised: increment(-current.confirmed_amount), updated_at: serverTimestamp() });
    }
    tx.update(receiptRef(receipt.id), {
      status: RECEIPT_STATUS.PENDING, confirmed_amount: null, entry_id: null, reviewed_by: user.uid, reviewed_at: serverTimestamp(),
    });
  });
  await audit('club_donation_receipt_status_updated', user, { receipt_id: receipt.id, status: RECEIPT_STATUS.PENDING });
}

/* ============================== Comprovantes ============================== */

const receiptsWhere = async (...conditions) => {
  const snap = await getDocs(query(collection(db, COL.donationReceipts), ...conditions));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

export async function listAllDonationReceipts(clubId) {
  try {
    return await receiptsWhere(where('club_id', '==', clubId), orderBy('created_at_ms', 'desc'));
  } catch (err) {
    logger.info('listAllDonationReceipts: sem ordenação do banco', { clubId, err: err?.code });
    return (await receiptsWhere(where('club_id', '==', clubId))).sort(newestFirst);
  }
}

/** Os comprovantes que a própria pessoa enviou a este abrigo. */
export async function listMyReceipts(clubId, uid) {
  return (await receiptsWhere(where('user_id', '==', uid))).filter((r) => r.club_id === clubId).sort(newestFirst);
}

export async function createDonationReceipt(campaign, { file, amount, note }, user, profile) {
  requireUser(user);
  if (!file) throw new Error('Anexe o comprovante (imagem ou PDF).');
  const input = normalizeReceiptInput({ amount, note });
  // Comprovante traz nome, CPF e conta: vai para a pasta fechada, não para `uploads/`.
  const up = await uploadFile(file, { uid: user.uid, folder: campaign.club_id, root: 'shelter_receipts' });
  const { id } = doc(collection(db, COL.donationReceipts));
  const name = personName(user, profile, 'Alguém');
  await setDoc(receiptRef(id), {
    id,
    donation_id: campaign.id,
    club_id: campaign.club_id,
    user_id: user.uid,
    user_name: name,
    user_photo: profile?.photo_url || user.photoURL || '',
    file_url: up.url,
    file_name: up.name,
    file_type: up.content_type,
    file_size: up.size,
    ...input,
    terms_version: DONATION_TERMS_VERSION,
    status: RECEIPT_STATUS.PENDING,
    created_at_ms: Date.now(),
    created_at: serverTimestamp(),
  });
  await audit('donation_terms_accepted', user, {
    club_id: campaign.club_id, donation_id: campaign.id, terms_version: DONATION_TERMS_VERSION, terms_label: DONATION_TERMS_SHORT_LABEL,
  });
  await audit('club_donation_receipt_submitted', user, { donation_id: campaign.id, receipt_id: id });
  await notifyUsers(await listClubStaffIds(campaign.club_id, CLUB_PERMISSION.DONATIONS), {
    title: 'Comprovante de doação para conferir', message: `${name} doou para "${campaign.title}".`, link: `/organizacoes/${campaign.club_id}/admin?tab=donations`, actor: user,
  });
}

/** Não reconhecido, ou de volta para a fila. */
export async function setReceiptRejected(receipt, rejected, user) {
  const status = rejected ? RECEIPT_STATUS.REJECTED : RECEIPT_STATUS.PENDING;
  await updateDoc(receiptRef(receipt.id), { status, reviewed_by: user.uid, reviewed_at: serverTimestamp() });
  await audit('club_donation_receipt_status_updated', user, { receipt_id: receipt.id, status });
  if (rejected) {
    await createNotification({
      userId: receipt.user_id, title: 'Comprovante não reconhecido', message: 'O abrigo não encontrou essa doação na conta. Fale com a equipe pela conversa.', link: publicLink(receipt.club_id), actor: user,
    });
  }
}

export async function deleteDonationReceipt(receipt, user) {
  await deleteDoc(receiptRef(receipt.id));
  await audit('club_donation_receipt_deleted', user, { receipt_id: receipt.id });
}
