/**
 * Selo de abrigo verificado (flag SHELTER_VERIFIED_V1).
 *   club_verification_requests/{clubId}  pedido, só da administração do abrigo e da plataforma
 *   club_verifications/{clubId}          selo público, gravado só pela plataforma
 *
 * O selo fica fora de `clubs/{id}` porque o abrigo pode editar aquele documento.
 */
import {
  collection, doc, getDoc, getDocs, limit, query, setDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { notice } from '@/core/lib/appearanceStore';
import { createAuditLog } from '@/core/services/auditService';
import { createNotification } from '@/core/services/notificationService';
import { refusalSchema, verificationSchema, verifiedIdentity } from '../domain/verification';

const requestRef = (clubId) => doc(db, 'club_verification_requests', clubId);
const badgeRef = (clubId) => doc(db, 'club_verifications', clubId);

function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error(result.error.issues[0].message);
  return result.data;
}

/** Todos os selos, por id do abrigo. */
export async function listVerifications() {
  // ponytail: uma leitura por abrigo verificado; paginar se passarem de mil.
  const snap = await getDocs(query(collection(db, 'club_verifications'), limit(1000)));
  return Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
}

export async function getRequest(clubId) {
  const snap = await getDoc(requestRef(clubId));
  return snap.exists() ? snap.data() : null;
}

export async function listPendingRequests() {
  const snap = await getDocs(query(collection(db, 'club_verification_requests'), where('status', '==', 'pending'), limit(100)));
  return snap.docs.map((d) => d.data()).sort((a, b) => a.requested_at_ms - b.requested_at_ms);
}

export async function requestVerification(club, input, user) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  await setDoc(requestRef(club.id), {
    ...parse(verificationSchema, input),
    ...verifiedIdentity(club),
    club_id: club.id,
    status: 'pending',
    reason: '',
    requested_by: user.uid,
    requested_at_ms: Date.now(),
  });
  await createAuditLog({ action: 'club_verification_requested', actor: user, details: { club_id: club.id } }).catch(() => {});
}

/**
 * Sem motivo, aprova; com motivo, recusa ou retira o selo. `shown` é o pedido
 * que estava na tela: o selo vale para o nome e o CNPJ que a pessoa conferiu,
 * mesmo que o abrigo troque o pedido enquanto isso.
 */
export async function decideVerification(clubId, reason, user, shown) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  const approve = reason === null;
  const text = approve ? '' : parse(refusalSchema, reason);
  const request = shown || (approve ? null : await getRequest(clubId));
  if (!request) throw new Error('Pedido não encontrado.');
  const batch = writeBatch(db);
  batch.update(requestRef(clubId), { status: approve ? 'verified' : 'refused', reason: text, decided_at_ms: Date.now() });
  if (approve) {
    batch.set(badgeRef(clubId), {
      club_id: clubId, club_name: request.club_name, cnpj: request.cnpj, verified_at_ms: Date.now(),
    });
  } else batch.delete(badgeRef(clubId));
  await batch.commit();
  await createAuditLog({
    action: approve ? 'club_verification_approved' : 'club_verification_refused', actor: user, details: { club_id: clubId },
  }).catch(() => {});
  await createNotification({
    userId: request.requested_by,
    ...(approve ? notice('equipe.verificado', { abrigo: request.club_name }) : notice('equipe.nao_verificado', { motivo: text })),
    link: `/organizacoes/${clubId}/admin?tab=general`,
  }).catch(() => {});
}
