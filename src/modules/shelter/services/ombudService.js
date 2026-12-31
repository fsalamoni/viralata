/**
 * Ouvidoria do abrigo (flag SHELTER_OMBUD_V1).
 *   clubs/{id}/ombud_reports/{protocolo}
 *
 * Quem envia nunca é registrado: nem no documento, nem no aviso, nem na
 * auditoria. Não acrescente `actor` nem uid a `sendReport`; as regras recusam
 * qualquer campo além dos previstos.
 */
import {
  collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { notifyUsers } from '@/core/services/notificationService';
import { listClubStaffIds } from '@/modules/organizations/services/clubStaffService';
import {
  OMBUD_KIND_LABELS, newProtocolId, ombudSchema, parseProtocol, replySchema,
} from '../domain/operational/ombud';

const col = (clubId) => collection(db, 'clubs', clubId, 'ombud_reports');

function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error(result.error.issues[0].message);
  return result.data;
}

/** Grava e devolve o protocolo. */
export async function sendReport(clubId, input) {
  const value = parse(ombudSchema, input);
  const id = newProtocolId();
  await setDoc(doc(col(clubId), id), {
    ...value, club_id: clubId, status: 'new', reply: '', created_at: serverTimestamp(),
  });
  // Só a administração lê a ouvidoria: 'admin_only' não é uma permissão que se dê a membro comum.
  // Sem esperar: se a conexão cair aqui, a pessoa já tem o protocolo.
  listClubStaffIds(clubId, 'admin_only').then((ids) => notifyUsers(ids, {
    title: 'Nova mensagem na ouvidoria',
    message: `Tipo: ${OMBUD_KIND_LABELS[value.kind]}. Abra o painel para ler e responder.`,
    link: `/organizacoes/${clubId}/admin?tab=engagement:ombud`,
  })).catch(() => {});
  return id;
}

const toReport = (snap) => {
  const { created_at: at, ...data } = snap.data();
  return { ...data, id: snap.id, created_at_ms: at?.toMillis?.() ?? Date.now() };
};

export async function getByProtocol(clubId, protocol) {
  const id = parseProtocol(protocol);
  if (!id) throw new Error('Confira o protocolo: são 16 letras e números.');
  const snap = await getDoc(doc(col(clubId), id));
  if (!snap.exists()) throw new Error('Protocolo não encontrado neste abrigo.');
  return toReport(snap);
}

export async function listReports(clubId) {
  const snap = await getDocs(query(col(clubId), orderBy('created_at', 'desc'), limit(200)));
  return snap.docs.map(toReport);
}

/** Com resposta, encerra; sem resposta, marca que está em análise. */
export async function answerReport(clubId, id, reply, user) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  const patch = reply === null ? { status: 'analyzing' } : { status: 'closed', reply: parse(replySchema, reply) };
  await updateDoc(doc(col(clubId), id), { ...patch, updated_at_ms: Date.now() });
  await createAuditLog({
    action: 'shelter_ombud_answered', actor: user, details: { club_id: clubId, status: patch.status },
  }).catch(() => {});
}
