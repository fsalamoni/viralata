import { collection, getCountFromServer, getDocs, doc, limit, orderBy, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { deletePublicProfile } from '@/core/services/publicProfileService';
import { parseTimestamp } from '@/core/utils/timestamp';
import { CLUB_DIRECTORY_STATUS, normalizeClubDirectoryStatus } from '@/modules/communities/domain/directory';

/** Números, pendências e últimas ações do painel do administrador. */
export async function getAdminOverview() {
  const count = async (q) => (await getCountFromServer(q)).data().count;
  const [users, pets, clubs, reports, clubsInReview, logs] = await Promise.all([
    count(collection(db, 'users')),
    count(collection(db, 'pets')),
    count(collection(db, 'clubs')),
    count(query(collection(db, 'abuse_reports'), where('status', '==', 'pending'))),
    count(query(collection(db, 'clubs'), where('directory_status', '==', CLUB_DIRECTORY_STATUS.REVIEW))),
    getDocs(query(collection(db, 'audit_logs'), orderBy('created_at_ms', 'desc'), limit(5))),
  ]);
  return { users, pets, clubs, reports, clubsInReview, recent: logs.docs.map((d) => ({ id: d.id, ...d.data() })) };
}

/** A coleção inteira, do mais novo ao mais antigo. Ordena aqui porque `orderBy` esconderia quem não tem data. */
async function listNewestFirst(name) {
  if (!db) return [];
  const at = (d) => parseTimestamp(d.created_at)?.getTime() || 0;
  const snap = await getDocs(collection(db, name));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => at(b) - at(a));
}

// ponytail: lê todos os documentos a cada visita; paginar no servidor quando passar de alguns milhares.
export const listAllUsers = () => listNewestFirst('users');
export const listAllPets = () => listNewestFirst('pets');

/** Últimos avisos do sino, de todas as pessoas. */
export async function listRecentNotifications(max) {
  if (!db) return [];
  const snap = await getDocs(query(collection(db, 'notifications'), orderBy('created_at', 'desc'), limit(max)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Bane um usuário, impedindo que ele acesse a plataforma. */
export async function banUser({ uid, email }, reason, actor, bannedUntil = null) {
  if (!db || !uid) throw new Error('Dados inválidos');
  if (!reason || String(reason).trim().length < 5) {
    throw new Error('Escreva o motivo, com pelo menos 5 letras.');
  }
  // TASK-178: bannedUntil = ISO string para banimento temporário;
  // null = perpétuo. O gate (FirebaseAuthContext) trata expiração.
  await updateDoc(doc(db, 'users', uid), {
    banned: true,
    banned_at: serverTimestamp(),
    banned_reason: String(reason).trim(),
    banned_until: bannedUntil || null,
    updated_at: serverTimestamp(),
  });
  await deletePublicProfile(uid);
  // TASK-351: targetUserId = admin agindo sobre outro usuário
  await createAuditLog({
    action: 'user_banned',
    actor,
    targetUserId: uid,
    details: { target_email: email || null, reason: String(reason).trim(), banned_until: bannedUntil || null },
  });
}

/** Remove o banimento de um usuário. */
export async function unbanUser({ uid, email }, actor) {
  if (!db || !uid) throw new Error('Dados inválidos');
  await updateDoc(doc(db, 'users', uid), {
    banned: false,
    banned_at: null,
    banned_reason: null,
    banned_until: null,
    updated_at: serverTimestamp(),
  });
  // TASK-351: targetUserId = admin agindo sobre outro usuário
  await createAuditLog({ action: 'user_unbanned', actor, targetUserId: uid, details: { target_email: email || null } });
}

/** Lista todas as organizações, inclusive fora do diretório público. */
export async function listAdminClubs() {
  if (!db) return [];
  const snap = await getDocs(collection(db, 'clubs'));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data(), directory_status: normalizeClubDirectoryStatus(d.data().directory_status) }))
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'));
}

/** Atualiza metadados globais de moderação/publicação de uma organização. */
export async function updateAdminClub(id, updates, actor) {
  if (!db || !id) throw new Error('Abrigo inválido.');

  const payload = {};
  if (updates.directory_status !== undefined) {
    payload.directory_status = normalizeClubDirectoryStatus(updates.directory_status);
  }
  if (updates.featured !== undefined) {
    payload.featured = Boolean(updates.featured);
  }
  if (updates.community_id !== undefined) {
    payload.community_id = String(updates.community_id || '').trim();
  }
  if (updates.community_name !== undefined) {
    payload.community_name = String(updates.community_name || '').trim();
  }

  if (Object.keys(payload).length === 0) return;

  await updateDoc(doc(db, 'clubs', id), {
    ...payload,
    updated_at: serverTimestamp(),
  });
  await createAuditLog({ action: 'admin_club_directory_updated', actor, details: { club_id: id, fields: payload } });
}
