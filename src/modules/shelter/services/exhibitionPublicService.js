/**
 * Feiras abertas ao público: `exhibitions_public`, espelho que só a function
 * grava (feira cancelada sai dele). Leitura livre, inclusive sem conta.
 */
import {
  collection, doc, getDoc, getDocs, limit, orderBy, query, where,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';

const read = (snap) => ({ id: snap.id, ...snap.data() });

/** Feiras que ainda não acabaram, a mais próxima primeiro. */
export async function listUpcomingPublicExhibitions(max = 60) {
  if (!db) return [];
  const snap = await getDocs(query(
    collection(db, 'exhibitions_public'),
    where('datetime_end', '>=', new Date().toISOString()),
    orderBy('datetime_end', 'asc'),
    limit(max),
  ));
  return snap.docs.map(read)
    .filter((e) => e.status !== 'completed')
    .sort((a, b) => String(a.datetime_start).localeCompare(String(b.datetime_start)));
}

export async function getPublicExhibition(id) {
  if (!db || !id) return null;
  const snap = await getDoc(doc(db, 'exhibitions_public', id));
  return snap.exists() ? read(snap) : null;
}
