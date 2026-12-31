/**
 * Quem, na equipe de uma organização, deve receber avisos de um assunto:
 * administração e membros com a permissão correspondente.
 */
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { CLUB_COLLECTIONS, CLUB_ROLE } from '../domain/constants.js';
import { hasClubPermission } from '../domain/permissions.js';

/**
 * Best-effort: um aviso que não encontra a equipe não pode desfazer a ação
 * que o originou, então a falha devolve lista vazia.
 */
export async function listClubStaffIds(clubId, permission) {
  if (!db || !clubId) return [];
  try {
    const snap = await getDocs(query(collection(db, CLUB_COLLECTIONS.members), where('club_id', '==', clubId)));
    return snap.docs
      .map((d) => d.data())
      .filter((m) => m.user_id
        && ([CLUB_ROLE.ADMIN, 'owner'].includes(m.role) || hasClubPermission(null, m, permission, m.user_id)))
      .map((m) => m.user_id);
  } catch (err) {
    logger.warn('listClubStaffIds', { clubId, err: String(err) });
    return [];
  }
}
