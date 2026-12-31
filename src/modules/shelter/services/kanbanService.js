/**
 * @fileoverview Cartões antigos do quadro "Pendências" (`kanban_cards`).
 *
 * O quadro saiu do painel: o abrigo usa só "Tarefas" (shelterTaskService).
 * Resta a leitura usada pelo acompanhamento pós-adoção, que passa a ler
 * `post_adoption` na etapa de adoção; quando isso acontecer, apagar este arquivo.
 */
import {
  collectionGroup, doc, getDoc, getDocs, query, where, orderBy, limit,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';

const CLUBS_COLLECTION = 'clubs';
const CARDS_SUBCOLLECTION = 'kanban_cards';

const boardRef = (clubId, boardId) => doc(db, CLUBS_COLLECTION, clubId, 'kanban_boards', boardId);
const columnRef = (clubId, columnId) => doc(db, CLUBS_COLLECTION, clubId, 'kanban_columns', columnId);

/** Cartões em que `uid` é responsável, em todos os abrigos, por prazo. */
export async function getMyCardsAll(uid) {
  if (!db) return [];
  if (!uid) return [];
  const q = query(
    collectionGroup(db, CARDS_SUBCOLLECTION),
    where('assignees', 'array-contains', uid),
    orderBy('due_at', 'asc'),
    limit(200),
  );
  const snap = await getDocs(q).catch(() => ({ docs: [], empty: true }));

  // Extrair shelter_club_id do path: clubs/{clubId}/kanban_cards/{cardId}
  const enriched = await Promise.all(
    snap.docs.map(async (docSnap) => {
      const card = { id: docSnap.id, ...docSnap.data() };
      const path = docSnap.ref.path; // clubs/{clubId}/kanban_cards/{cardId}
      // Reaproveita o helper puro (testado em kanbanService.getMyCardsAll.test.js)
      // para manter a regex em um único lugar.
      const { extractShelterClubIdFromCardsPath } = await import('./kanbanService.getMyCardsAll.js');
      const shelterClubId = extractShelterClubIdFromCardsPath(path);

      // Enrich com board + column
      const [boardSnap, colSnap, clubSnap] = await Promise.all([
        shelterClubId
          ? getDoc(boardRef(shelterClubId, card.board_id)).catch(() => ({ exists: () => false }))
          : Promise.resolve({ exists: () => false }),
        shelterClubId
          ? getDoc(columnRef(shelterClubId, card.column_id)).catch(() => ({ exists: () => false }))
          : Promise.resolve({ exists: () => false }),
        shelterClubId
          ? getDoc(doc(db, CLUBS_COLLECTION, shelterClubId)).catch(() => ({ exists: () => false }))
          : Promise.resolve({ exists: () => false }),
      ]);
      return {
        ...card,
        shelter_club_id: shelterClubId,
        shelter_club_name: clubSnap.exists() ? clubSnap.data().name : null,
        board_name: boardSnap.exists() ? boardSnap.data().name : null,
        column_name: colSnap.exists() ? colSnap.data().title : null,
        column_color: colSnap.exists() ? colSnap.data().color : null,
      };
    }),
  );
  return enriched;
}
