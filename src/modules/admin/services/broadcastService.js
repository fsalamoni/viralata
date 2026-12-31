/** Avisos do administrador para um grupo de pessoas. Os grupos saem de dados que já existem. */
import {
  collection, collectionGroup, getDocs, query, where,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { notifyUsers } from '@/core/services/notificationService';
import { createAuditLog } from '@/core/services/auditService';

export const BROADCAST_SEGMENTS = Object.freeze([
  { value: 'all', label: 'Todas as pessoas' },
  { value: 'adopters', label: 'Quem já pediu uma adoção' },
  { value: 'volunteers', label: 'Voluntários' },
  { value: 'shelter_admins', label: 'Quem administra um abrigo' },
  { value: 'city', label: 'Quem mora em uma cidade' },
]);

function normalize(text) {
  return String(text ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

/** Contas do grupo, sem repetir. */
export async function resolveSegmentUserIds(segment, { city } = {}) {
  if (!db) return [];
  const ids = new Set();

  if (segment === 'all' || segment === 'city') {
    const snap = await getDocs(collection(db, 'users'));
    const wanted = normalize(city);
    snap.docs.forEach((d) => {
      if (segment === 'city' && normalize(d.data().city) !== wanted) return;
      ids.add(d.id);
    });
  } else if (segment === 'adopters') {
    const snap = await getDocs(collection(db, 'adoption_interests'));
    snap.docs.forEach((d) => { if (d.data().user_id) ids.add(d.data().user_id); });
  } else if (segment === 'volunteers') {
    const snap = await getDocs(collectionGroup(db, 'volunteer_profile'));
    // Path: users/{uid}/volunteer_profile/main → uid é o 2º segmento.
    snap.docs.forEach((d) => {
      const uid = d.ref.path.split('/')[1];
      if (uid) ids.add(uid);
    });
  } else if (segment === 'shelter_admins') {
    const snap = await getDocs(
      query(collection(db, 'club_members'), where('role', '==', 'admin')),
    );
    snap.docs.forEach((d) => { if (d.data().user_id) ids.add(d.data().user_id); });
  } else {
    throw new Error('Grupo desconhecido.');
  }

  return Array.from(ids);
}

/**
 * Envia para as contas já conferidas na tela e registra no histórico. Devolve quantas receberam.
 * ponytail: grava do navegador, 400 por vez; passar para o servidor quando forem dezenas de milhares.
 */
export async function sendSegmentedBroadcast({ userIds, segment, city, title, message, link, actor }) {
  if (!title?.trim() || !message?.trim()) throw new Error('Escreva o título e a mensagem.');
  const sent = await notifyUsers(userIds, {
    title: title.trim(), message: message.trim(), type: 'admin_broadcast', link: link?.trim() || null, actor,
  });
  if (!sent) throw new Error('Não foi possível enviar. Tente de novo.');
  await createAuditLog({
    action: 'admin_broadcast_sent',
    actor,
    details: { segment, city: segment === 'city' ? city.trim() : null, recipients: sent, title: title.trim() },
  });
  return sent;
}
