/**
 * @fileoverview Perfil público: o que as outras pessoas podem ver de alguém.
 *
 * `users/{uid}` tem e-mail, telefone, moradia e preferências, e só a própria
 * pessoa e a administração leem. `public_profiles/{uid}` é a cópia com nome,
 * foto e cidade, gravada pela própria pessoa ao entrar e ao editar o perfil.
 */
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@/core/config/firebase';

const COLLECTION = 'public_profiles';

/** Só estes campos saem do perfil. As rules recusam qualquer outro. */
export function toPublicProfile(uid, profile = {}) {
  const text = (value, max) => String(value || '').trim().slice(0, max);
  return {
    uid,
    platform_name: text(profile.platform_name || profile.full_name, 120),
    photo_url: text(profile.photo_url, 2000),
    city: text(profile.city, 120),
    state: text(profile.state, 40),
  };
}

export async function savePublicProfile(uid, profile) {
  if (!db || !uid || profile?.banned || profile?.deleted) return;
  await setDoc(doc(db, COLLECTION, uid), { ...toPublicProfile(uid, profile), updated_at: serverTimestamp() });
}

export async function getPublicProfile(uid) {
  if (!db || !uid) return null;
  const snap = await getDoc(doc(db, COLLECTION, uid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function listPublicProfiles() {
  if (!db) return [];
  const snap = await getDocs(collection(db, COLLECTION));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function deletePublicProfile(uid) {
  await deleteDoc(doc(db, COLLECTION, uid));
}
