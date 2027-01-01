/**
 * Aparência e textos: rascunho, publicação e histórico.
 *
 * `appearance_versions/draft` é o rascunho; os outros documentos são o que já foi
 * publicado, e não mudam nem se apagam (`firestore.rules`). A versão no ar fica em
 * `platform_settings/global.appearance`, que o site já lê ao abrir: nenhuma leitura a mais.
 */
import {
  collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { EMPTY_APPEARANCE, describeChanges, normalizeAppearance } from '@/core/domain/appearance';
import { createAuditLog } from '@/core/services/auditService';

const COL = 'appearance_versions';
const draftRef = () => doc(db, COL, 'draft');

const signed = (appearance, actor) => ({
  appearance: normalizeAppearance(appearance),
  by: actor.uid,
  by_name: actor.displayName || '',
  created_at: serverTimestamp(),
});

/** @returns {Promise<object|null>} o rascunho guardado, ou null */
export async function getAppearanceDraft() {
  const snap = await getDoc(draftRef());
  return snap.exists() ? normalizeAppearance(snap.data().appearance) : null;
}

export const saveAppearanceDraft = (appearance, actor) => setDoc(draftRef(), signed(appearance, actor));
export const deleteAppearanceDraft = () => deleteDoc(draftRef());

/** Publica, registra no histórico e apaga o rascunho, tudo ou nada. */
export async function publishAppearance(appearance, actor, before = EMPTY_APPEARANCE) {
  const version = signed(appearance, actor);
  const changes = describeChanges(before, version.appearance) || 'nenhuma mudança';
  const batch = writeBatch(db);
  // `mergeFields` troca o campo inteiro: com `merge`, o que foi tirado continuaria lá.
  batch.set(doc(db, 'platform_settings', 'global'), { appearance: version.appearance, updated_at: serverTimestamp() }, { mergeFields: ['appearance', 'updated_at'] });
  batch.set(doc(collection(db, COL)), { ...version, changes, created_at_ms: Date.now() });
  batch.delete(draftRef());
  await batch.commit();
  await createAuditLog({ action: 'platform_appearance_published', actor, details: { changes } }).catch(() => {});
  return version.appearance;
}

/** As publicações mais recentes. O rascunho não tem `created_at_ms` e fica de fora. */
export async function listAppearanceVersions() {
  const snap = await getDocs(query(collection(db, COL), orderBy('created_at_ms', 'desc'), limit(30)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), appearance: normalizeAppearance(d.data().appearance) }));
}
