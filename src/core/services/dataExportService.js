/**
 * @fileoverview LGPD — portabilidade de dados (Art. 18, V).
 *
 * Reúne num arquivo JSON o que a plataforma guarda sobre a pessoa. Uma parte
 * que falhe não derruba o resto: o nome dela vai em `nao_incluido`, para a
 * tela avisar em vez de entregar um arquivo incompleto em silêncio.
 */
import { collection, collectionGroup, doc, getDoc, getDocs, orderBy, query, where } from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { getPublicProfile } from '@/core/services/publicProfileService';
import { listMyApplications } from '@/modules/shelter/services/adoptionService';
import { listMyFosterPlacements } from '@/modules/shelter/services/fosterService';
import { listMyOrders } from '@/modules/shelter/services/shelterStoreService';
import { queryByField, queryAuditLogs } from './dataExportService.internal';

/** Nome no arquivo: [coleção, campo que guarda o uid]. */
export const BY_FIELD = {
  pets: ['pets', 'owner_id'],
  adoption_interests: ['adoption_interests', 'user_id'],
  club_memberships: ['club_members', 'user_id'],
  club_join_requests: ['club_join_requests', 'user_id'],
  notifications: ['notifications', 'user_id'],
  abuse_reports: ['abuse_reports', 'reporter_uid'],
  ratings_given: ['adoption_ratings', 'rater_uid'],
  ratings_received: ['adoption_ratings', 'rated_uid'],
  donation_receipts: ['club_donation_receipts', 'user_id'],
  club_posts: ['club_posts', 'author_id'],
  club_post_comments: ['club_post_comments', 'author_id'],
  club_event_rsvps: ['club_event_rsvps', 'user_id'],
  community_posts: ['community_posts', 'author_id'],
  community_post_comments: ['community_post_comments', 'author_id'],
  community_forum_threads: ['community_forum_threads', 'author_id'],
  community_forum_messages: ['community_forum_messages', 'author_id'],
  community_members: ['community_members', 'user_id'],
  community_post_likes: ['community_post_likes', 'user_id'],
  community_events: ['community_events', 'created_by'],
  community_event_rsvps: ['community_event_rsvps', 'user_id'],
};

const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));
const listMyRosters = (uid) => getDocs(
  query(collectionGroup(db, 'volunteers'), where('volunteer_uid', '==', uid), orderBy('volunteer_name')),
).then(rows);

/** Conversas com as mensagens que a própria pessoa escreveu. */
const withMyMessages = (col, uid) => (threads) => Promise.all(threads.map(async (t) => ({
  ...t, my_messages: await queryByField(`${col}/${t.id}/messages`, 'sender_id', uid),
})));

export async function exportMyData(uid) {
  if (!db || !uid) throw new Error('Entre na sua conta para continuar.');

  const parts = {
    profile: () => getDoc(doc(db, 'users', uid)).then((s) => s.data() || null),
    public_profile: () => getPublicProfile(uid),
    pet_radar: () => getDoc(doc(db, 'pet_radars', uid)).then((s) => s.data() || null),
    ...Object.fromEntries(['adopter_profile', 'donor_profile', 'volunteer_profile', 'prefs', 'terms_acceptances']
      .map((sub) => [sub, () => getDocs(collection(db, 'users', uid, sub)).then(rows)])),
    ...Object.fromEntries(Object.entries(BY_FIELD)
      .map(([key, [col, field]]) => [key, () => queryByField(col, field, uid)])),
    adoption_applications: () => listMyApplications(uid),
    foster_placements: () => listMyFosterPlacements(uid),
    store_orders: () => listMyOrders(uid),
    // orderBy usa o índice de grupo que já existe; sem ele a consulta é recusada.
    volunteer_teams: () => listMyRosters(uid),
    conversations: () => getDocs(
      query(collection(db, 'conversations'), where('member_ids', 'array-contains', uid)),
    ).then(rows).then(withMyMessages('conversations', uid)),
    shelter_chats: () => queryByField('club_chat_threads', 'user_id', uid)
      .then(withMyMessages('club_chat_threads', uid)),
    audit_logs: () => queryAuditLogs(uid),
  };

  const keys = Object.keys(parts);
  const results = await Promise.allSettled(keys.map((k) => parts[k]()));
  const data = Object.fromEntries(keys.map((k, i) => [k, results[i].value ?? null]));
  const missing = keys.filter((_, i) => results[i].status === 'rejected');

  // A pessoa tem direito a saber quando os dados foram baixados (Art. 37).
  await createAuditLog({
    action: 'data_export_requested',
    actor: { uid, email: data.profile?.email },
    details: {
      missing,
      counts: Object.fromEntries(Object.entries(data).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length])),
    },
  }).catch(() => {});

  return {
    exported_at: new Date().toISOString(),
    lgpd_article: 'Art. 18, V — direito de portabilidade',
    nao_incluido: missing,
    ...data,
  };
}

/** Dispara o download do export como um arquivo .json. */
export function downloadDataExport(data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `viralata-meus-dados-${new Date().toLocaleDateString('sv-SE')}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
