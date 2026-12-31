/**
 * Documentos do abrigo em `clubs/{id}/documents/{docId}`. O público só consegue
 * ler os publicados, por isso a consulta dele filtra por `published`.
 */
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, query, setDoc, where,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { shelterDocumentSchema, sortDocuments } from '../domain/documents/shelterDocuments';

const col = (clubId) => collection(db, 'clubs', clubId, 'documents');
const read = async (q) => sortDocuments((await getDocs(q)).docs.map((d) => ({ ...d.data(), id: d.id })));

export const listDocuments = (clubId) => read(query(col(clubId), limit(100)));
export const listPublishedDocuments = (clubId) => read(query(col(clubId), where('published', '==', true), limit(100)));

/** `null` quando não existe ou ainda não foi publicado: para quem lê, dá no mesmo. */
export async function getDocument(clubId, docId) {
  try {
    const snap = await getDoc(doc(col(clubId), docId));
    return snap.exists() ? { ...snap.data(), id: snap.id } : null;
  } catch (err) {
    if (err?.code === 'permission-denied') return null;
    throw err;
  }
}

export async function saveDocument(clubId, current, input, user) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  const parsed = shelterDocumentSchema.safeParse(input);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);
  const now = Date.now();
  const data = {
    ...parsed.data,
    club_id: clubId,
    updated_by: user.uid,
    updated_at_ms: now,
    created_at_ms: current?.created_at_ms ?? now,
  };
  if (current?.id) await setDoc(doc(col(clubId), current.id), data);
  else await addDoc(col(clubId), data);
  await createAuditLog({ action: 'shelter_document_saved', actor: user, details: { club_id: clubId, title: data.title } }).catch(() => {});
}

export async function deleteDocument(clubId, document, user) {
  await deleteDoc(doc(col(clubId), document.id));
  await createAuditLog({ action: 'shelter_document_deleted', actor: user, details: { club_id: clubId, title: document.title } }).catch(() => {});
}
