import {
  increment,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  limit,
  orderBy,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { parseTimestamp } from '@/core/utils/timestamp';
import { createAuditLog } from '@/core/services/auditService';
import { COMMUNITY_COLLECTION, COMMUNITY_VISIBILITY, normalizeCommunityVisibility } from '@/modules/communities/domain/constants';
import { isCommunityPubliclyVisible, sortCommunities } from '@/modules/communities/domain/directory';
import { communityEventInputSchema, parseOrThrow } from '@/modules/communities/domain/schemas';
import { deleteCommunityContent } from './communityContentService';

function trimmed(value) {
  return String(value ?? '').trim();
}

const CLEAN = {
  name: trimmed,
  description: trimmed,
  city: trimmed,
  state: (value) => trimmed(value).toUpperCase(),
  cover_url: trimmed,
  visibility: normalizeCommunityVisibility,
  // Destaque e posição: só a plataforma muda (as regras do banco conferem).
  featured: Boolean,
  priority: (value) => Number.parseInt(value, 10) || 0,
};

/** Só os campos que vieram: salvar o nome não pode apagar a cidade. */
function cleanCommunity(data = {}) {
  const fields = Object.fromEntries(Object.entries(CLEAN)
    .filter(([key]) => data[key] !== undefined)
    .map(([key, clean]) => [key, clean(data[key])]));
  if ('name' in fields && !fields.name) throw new Error('Informe o nome da comunidade.');
  return fields;
}

/**
 * Repete a mudança nos abrigos ligados à comunidade. Quem cuida da comunidade
 * pode não cuidar do abrigo: o que as regras recusarem fica para o abrigo.
 */
async function updateLinkedClubs(communityId, payload) {
  const clubs = await getDocs(query(collection(db, 'clubs'), where('community_id', '==', communityId)));
  const results = await Promise.allSettled(
    clubs.docs.map((club) => updateDoc(club.ref, { ...payload, updated_at: serverTimestamp() })),
  );
  return results.filter((r) => r.status === 'fulfilled').length;
}

export async function listCommunities({ includeHidden = false } = {}) {
  if (!db) return [];
  const snap = await getDocs(collection(db, COMMUNITY_COLLECTION));
  const communities = snap.docs.map((item) => ({ id: item.id, ...item.data() }));
  const filtered = includeHidden
    ? communities
    : communities.filter((community) => normalizeCommunityVisibility(community.visibility) === COMMUNITY_VISIBILITY.PUBLIC);
  return sortCommunities(filtered);
}

export async function getCommunity(id) {
  if (!db || !id) return null;
  const snap = await getDoc(doc(db, COMMUNITY_COLLECTION, id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/**
 * Lista as comunidades do usuário (dedup por id), unindo:
 *  1. Comunidades onde é DONO (`communities.owner_id`).
 *  2. Comunidades onde tem membership (`community_members.user_id`).
 * Necessário para a V4 detectar a persona `community_staff` — antes não
 * havia nenhum serviço que enumerasse as comunidades de um usuário.
 * @param {string} userId
 * @returns {Promise<Array<object & { my_role: string }>>}
 */
export async function listMyCommunities(userId) {
  if (!db || !userId) return [];
  const [ownedSnap, memberSnap] = await Promise.all([
    getDocs(query(collection(db, COMMUNITY_COLLECTION), where('owner_id', '==', userId))),
    getDocs(query(collection(db, 'community_members'), where('user_id', '==', userId))),
  ]);
  const byId = new Map();
  for (const d of ownedSnap.docs) {
    byId.set(d.id, { id: d.id, ...d.data(), my_role: 'admin' });
  }
  const memberships = memberSnap.docs.map((d) => d.data());
  await Promise.all(
    memberships.map(async (m) => {
      if (byId.has(m.community_id)) return;
      const community = await getCommunity(m.community_id);
      if (community) byId.set(m.community_id, { ...community, my_role: m.role || 'member', my_permissions: m.permissions });
    }),
  );
  return Array.from(byId.values());
}

export async function createCommunity(data, user) {
  if (!db) throw new Error('Banco indisponível.');
  if (!user?.uid) throw new Error('Entre na sua conta para criar uma comunidade.');
  const fields = cleanCommunity({ description: '', city: '', state: '', cover_url: '', visibility: '', ...data, name: data?.name ?? '' });

  const ref = doc(collection(db, COMMUNITY_COLLECTION));
  await setDoc(ref, {
    id: ref.id,
    featured: false,
    priority: 0,
    ...fields,
    owner_id: user.uid,
    invite_code: communityInviteCode(),
    member_count: 1,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });
  // Separado de propósito: as regras conferem o dono na comunidade já gravada.
  await setDoc(doc(db, 'community_members', `${ref.id}_${user.uid}`), {
    community_id: ref.id,
    user_id: user.uid,
    role: 'admin',
    joined_at: serverTimestamp(),
  });

  await createAuditLog({ action: 'community_created', actor: user, details: { community_id: ref.id, name: fields.name } });
  return ref.id;
}

export async function updateCommunity(id, updates, actor) {
  if (!db || !id) throw new Error('Comunidade inválida.');
  const fields = cleanCommunity(updates);
  await updateDoc(doc(db, COMMUNITY_COLLECTION, id), { ...fields, updated_at: serverTimestamp() });
  if (fields.name) await updateLinkedClubs(id, { community_name: fields.name });
  await createAuditLog({ action: 'community_updated', actor, details: { community_id: id, fields: Object.keys(fields) } });
}

/** Exclui a comunidade com tudo o que é dela. O documento dela sai por último: as regras o consultam até lá. */
export async function deleteCommunity(id, actor) {
  if (!db || !id) throw new Error('Comunidade inválida.');
  // Confere antes de começar: quem administra pode apagar o conteúdo, e as regras só recusariam no último passo.
  const community = await getCommunity(id);
  if (!community || community.owner_id !== actor?.uid) {
    const me = await getDoc(doc(db, 'users', actor.uid));
    if (me.data()?.role !== 'platform_admin') throw new Error('Só quem criou a comunidade pode excluir.');
  }
  const detachedClubs = await updateLinkedClubs(id, { community_id: '', community_name: '' });
  await deleteCommunityContent(id);
  await deleteDoc(doc(db, COMMUNITY_COLLECTION, id));
  await createAuditLog({ action: 'community_deleted', actor, details: { community_id: id, detached_clubs: detachedClubs } });
}

/** Entra na comunidade: participação e contador no mesmo commit. Já é membro? Não faz nada. */
export async function joinCommunity(communityId, userId) {
  const memberRef = doc(db, 'community_members', `${communityId}_${userId}`);
  if ((await getDoc(memberRef)).exists()) return;
  const batch = writeBatch(db);
  batch.set(memberRef, {
    community_id: communityId,
    user_id: userId,
    role: 'member',
    joined_at: serverTimestamp(),
  });
  batch.update(doc(db, COMMUNITY_COLLECTION, communityId), { member_count: increment(1), updated_at: serverTimestamp() });
  await batch.commit();
}

/** Gera um código de convite curto para a comunidade (ex.: COM-AB12CD). */
export function communityInviteCode() {
  return `COM-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}

/** Busca uma comunidade pelo código de convite. Retorna null se não achar. */
export async function getCommunityByInviteCode(code) {
  if (!db) return null;
  const trimmed = String(code || '').trim().toUpperCase();
  if (!trimmed) return null;
  const snap = await getDocs(query(collection(db, COMMUNITY_COLLECTION), where('invite_code', '==', trimmed)));
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...d.data() };
}

/**
 * Vincula o usuário à equipe de uma comunidade pelo código de convite.
 * Idempotente: se já é membro, apenas retorna a comunidade.
 */
export async function joinCommunityByCode(code, user) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  const community = await getCommunityByInviteCode(code);
  if (!community) throw new Error('Este código não vale. Confira com quem administra a comunidade.');

  await joinCommunity(community.id, user.uid);
  await createAuditLog({ action: 'community_member_joined', actor: user, details: { community_id: community.id } });
  return community;
}

export async function getCommunityMembership(communityId, userId) {
  if (!db || !communityId || !userId) return null;
  const snap = await getDoc(doc(db, 'community_members', `${communityId}_${userId}`));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function listCommunityEvents(communityId) {
  const q = query(collection(db, 'community_events'), where('community_id', '==', communityId), orderBy('starts_at', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

/** Próximos eventos das comunidades abertas, a partir de hoje, com o nome e a cidade de cada uma. */
export async function listUpcomingCommunityEvents(max = 60) {
  if (!db) return [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const snap = await getDocs(query(
    collection(db, 'community_events'),
    where('starts_at', '>=', today.toISOString()),
    orderBy('starts_at', 'asc'),
    limit(max),
  ));
  const events = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const ids = [...new Set(events.map((e) => e.community_id))];
  // Comunidade fechada pode recusar a leitura: o evento dela fica de fora.
  const communities = await Promise.all(ids.map((id) => getCommunity(id).catch(() => null)));
  const open = new Map(communities.filter((c) => c && isCommunityPubliclyVisible(c)).map((c) => [c.id, c]));
  return events
    .filter((e) => open.has(e.community_id))
    .map((e) => ({ ...e, community_name: open.get(e.community_id).name, city: open.get(e.community_id).city || '' }));
}

export async function createCommunityEvent(communityId, data, user) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
  const input = parseOrThrow(communityEventInputSchema, data);

  const ref = doc(collection(db, 'community_events'));
  await setDoc(ref, {
    community_id: communityId,
    title: input.title,
    description: input.description,
    location: input.location,
    starts_at: input.starts_at,
    created_by: user.uid,
    created_at: serverTimestamp()
  });
  return ref.id;
}

export async function updateCommunityEvent(eventId, data) {
  const { title, description, location, starts_at } = parseOrThrow(communityEventInputSchema, data);
  await updateDoc(doc(db, 'community_events', eventId), { title, description, location, starts_at });
}

export async function deleteCommunityEvent(eventId) {
  await deleteDoc(doc(db, 'community_events', eventId));
}

export async function listCommunityMembers(communityId) {
  const q = query(collection(db, 'community_members'), where('community_id', '==', communityId));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function setCommunityMemberRole(communityId, targetUserId, newRole, actor) {
  const memberRef = doc(db, 'community_members', `${communityId}_${targetUserId}`);
  await updateDoc(memberRef, { role: newRole });
  // TASK-351: targetUserId para distinguir actor ≠ target
  await createAuditLog({ action: 'community_member_role_updated', actor, targetUserId, details: { community_id: communityId, role: newRole } });
}

export async function setCommunityMemberPermissions(communityId, targetUserId, permissions, actor) {
  const memberRef = doc(db, 'community_members', `${communityId}_${targetUserId}`);
  await updateDoc(memberRef, { permissions });
  // TASK-351: targetUserId para distinguir actor ≠ target
  await createAuditLog({ action: 'community_member_permissions_updated', actor, targetUserId, details: { community_id: communityId, permissions } });
}

export async function removeCommunityMember(communityId, targetUserId, actor) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'community_members', `${communityId}_${targetUserId}`));
  batch.update(doc(db, COMMUNITY_COLLECTION, communityId), { member_count: increment(-1), updated_at: serverTimestamp() });
  await batch.commit();
  // TASK-351: targetUserId para distinguir actor ≠ target
  await createAuditLog({ action: 'community_member_removed', actor, targetUserId, details: { community_id: communityId } });
}

// ─── Community Event RSVP ─────────────────────────────────────────────────────

const COMMUNITY_EVENT_RSVP_COLLECTION = 'community_event_rsvps';

export async function getCommunityEvent(communityId, eventId) {
  if (!db || !eventId) return null;
  const snap = await getDoc(doc(db, 'community_events', eventId));
  if (!snap.exists() || snap.data().community_id !== communityId) return null;
  return { id: snap.id, ...snap.data() };
}

export async function getCommunityEventRsvps(eventId) {
  if (!db || !eventId) return [];
  const q = query(
    collection(db, COMMUNITY_EVENT_RSVP_COLLECTION),
    where('event_id', '==', eventId),
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.created_at?.seconds || 0) - (a.created_at?.seconds || 0));
}

/** Próximos eventos de comunidade a que a pessoa respondeu "vou" ou "talvez", em ordem de data. */
export async function listMyUpcomingCommunityEvents(userId) {
  if (!db || !userId) return [];
  const snap = await getDocs(query(collection(db, COMMUNITY_EVENT_RSVP_COLLECTION), where('user_id', '==', userId)));
  const eventIds = snap.docs.map((d) => d.data()).filter((r) => r.status !== 'not_going').map((r) => r.event_id);
  const events = await Promise.all(eventIds.map((id) => getDoc(doc(db, 'community_events', id))));
  const now = Date.now();
  return events
    .filter((e) => e.exists())
    .map((e) => ({ id: e.id, ...e.data(), at: parseTimestamp(e.data().starts_at)?.getTime() }))
    .filter((e) => e.at >= now)
    .sort((x, y) => x.at - y.at)
    .slice(0, 6);
}

export async function setCommunityEventRsvp(eventId, userId, userName, userPhoto, status) {
  if (!db || !eventId || !userId) throw new Error('Parâmetros obrigatórios não informados.');
  const rsvpId = `${eventId}_${userId}`;
  await setDoc(doc(db, COMMUNITY_EVENT_RSVP_COLLECTION, rsvpId), {
    event_id: eventId,
    user_id: userId,
    user_name: userName || 'Membro',
    user_photo: userPhoto || '',
    status,
    created_at: serverTimestamp(),
  });
}

export async function removeCommunityEventRsvp(eventId, userId) {
  if (!db || !eventId || !userId) return;
  await deleteDoc(doc(db, COMMUNITY_EVENT_RSVP_COLLECTION, `${eventId}_${userId}`));
}
