/**
 * O que quem é de fora enxerga da equipe de um abrigo.
 *
 * `club_members` tem e-mail, telefone e endereço, e só a equipe lê.
 * `club_public_members` é a cópia com o que cada pessoa deixou público, mais
 * papel e permissões, que dizem quem recebe os avisos de cada assunto.
 */
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { CLUB_COLLECTIONS, CLUB_ROLE } from '../domain/constants.js';
import { hasClubPermission } from '../domain/permissions.js';
import { toPublicMember } from '../domain/privacy.js';

const publicRef = (member) => doc(db, CLUB_COLLECTIONS.publicMembers, `${member.club_id}_${member.user_id}`);

/** Refaz a cópia pública de um membro. Chamar depois de qualquer mudança nele. */
export async function publishMember(clubId, userId) {
  const ref = publicRef({ club_id: clubId, user_id: userId });
  const snap = await getDoc(doc(db, CLUB_COLLECTIONS.members, `${clubId}_${userId}`));
  await (snap.exists() ? setDoc(ref, toPublicMember(snap.data())) : deleteDoc(ref));
}

/** Ao entrar no app: cobre quem já era da equipe antes de a cópia existir. */
export async function publishMyMemberships(userId) {
  if (!db || !userId) return;
  const snap = await getDocs(query(collection(db, CLUB_COLLECTIONS.members), where('user_id', '==', userId)));
  await Promise.all(snap.docs.map((d) => setDoc(publicRef(d.data()), toPublicMember(d.data()))));
}

export async function listPublicClubMembers(clubId) {
  if (!db || !clubId) return [];
  const snap = await getDocs(query(collection(db, CLUB_COLLECTIONS.publicMembers), where('club_id', '==', clubId)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Quem deve receber avisos de um assunto: quem criou o abrigo, a administração
 * e os membros com a permissão. Sem `permission`, só a administração.
 *
 * Best-effort: um aviso que não encontra a equipe não pode desfazer a ação
 * que o originou, então a falha devolve lista vazia.
 */
export async function listClubStaffIds(clubId, permission) {
  if (!db || !clubId) return [];
  try {
    const [club, members] = await Promise.all([
      getDoc(doc(db, CLUB_COLLECTIONS.clubs, clubId)),
      listPublicClubMembers(clubId),
    ]);
    const staff = members
      .filter((m) => [CLUB_ROLE.ADMIN, 'owner'].includes(m.role) || hasClubPermission(null, m, permission, m.user_id))
      .map((m) => m.user_id);
    return [...new Set([club.data()?.created_by, ...staff])].filter(Boolean);
  } catch (err) {
    logger.warn('listClubStaffIds', { clubId, err: String(err) });
    return [];
  }
}
