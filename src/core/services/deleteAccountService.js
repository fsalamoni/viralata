/**
 * @fileoverview LGPD — direito ao esquecimento (Art. 18, VI).
 *
 * Encerra o que está em aberto (pedidos de adoção, pets anunciados, equipes e
 * comunidades), troca o nome da pessoa por `[conta excluída]` no que ela
 * publicou, apaga o perfil e exclui a conta de autenticação.
 *
 * Fica guardado, porque é prova ou trilha legal: `audit_logs`, os aceites de
 * termo (`users/{uid}/terms_acceptances` e o termo de voluntariado, Lei
 * 14.063/2020) e as adoções concluídas. O texto das publicações e mensagens
 * continua para não quebrar a conversa dos outros, sem o nome.
 *
 * Cada etapa falha sozinha: uma recusa não impede as seguintes.
 *
 * @see docs/VOLUNTEER_MODULE.md
 */
import {
  doc, setDoc, getDoc, deleteDoc, serverTimestamp,
  collection, collectionGroup, getDocs, query, where, orderBy, writeBatch,
} from 'firebase/firestore';
import { deleteUser } from 'firebase/auth';
import { db, auth } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { deletePublicProfile } from '@/core/services/publicProfileService';
import { logger } from '@/core/lib/logger';
import { removeCommunityMember } from '@/modules/communities/services/communityService';
import { listClubMembers, listMyClubs, leaveClub } from '@/modules/organizations/services/clubService';
import { cancelApplication, listMyApplications } from '@/modules/shelter/services/adoptionService';
import { isTerminal } from '@/modules/shelter/domain/operational/adoption';
import { ANONYMIZED_NAME, LEFT_REASON_ACCOUNT_DELETED } from './deleteAccountService.constants';

/** Documentos de `col` em que `field` é a pessoa. */
async function mine(col, field, uid) {
  return (await getDocs(query(collection(db, col), where(field, '==', uid)))).docs;
}

/** Aplica `write(batch, doc)` em lotes: o Firestore aceita até 500 gravações por lote. */
async function writeAll(docs, write) {
  for (let i = 0; i < docs.length; i += 400) {
    const batch = writeBatch(db);
    docs.slice(i, i + 400).forEach((d) => write(batch, d));
    await batch.commit();
  }
  return docs.length;
}

const remove = (batch, d) => batch.delete(d.ref);
const rename = (fields) => (batch, d) => batch.update(d.ref, fields);

const ANON_AUTHOR = { author_name: ANONYMIZED_NAME, author_photo: null };
const ANON_SENDER = { sender_name: ANONYMIZED_NAME, sender_photo: '' };

// 'owner' só existe em registros antigos.
const isAdmin = (role) => role === 'admin' || role === 'owner';

/** Abrigos que ficariam sem ninguém na administração se a pessoa saísse. */
async function sheltersWithoutOtherAdmin(uid) {
  const clubs = (await listMyClubs(uid)).filter((club) => isAdmin(club.my_role));
  const alone = await Promise.all(clubs.map(async (club) => {
    const members = await listClubMembers(club.id);
    return !members.some((m) => isAdmin(m.role) && m.user_id !== uid);
  }));
  return clubs.filter((_, i) => alone[i]);
}

export async function deleteMyAccount(user) {
  if (!db || !auth?.currentUser || !user?.uid) throw new Error('Entre na sua conta para continuar.');
  const uid = user.uid;

  // O Firebase só exclui a conta com login feito há menos de 5 minutos. Conferir
  // ANTES: senão o perfil era apagado e a conta continuava existindo.
  const lastLogin = Date.parse(auth.currentUser.metadata?.lastSignInTime || '');
  if (lastLogin && Date.now() - lastLogin > 4 * 60 * 1000) {
    throw Object.assign(new Error('Entre novamente para excluir a conta.'), { code: 'auth/requires-recent-login' });
  }

  const orphans = await sheltersWithoutOtherAdmin(uid);
  if (orphans.length > 0) {
    throw Object.assign(new Error(`Só você administra ${orphans.map((c) => c.name).join(', ')}.`), {
      code: 'account/only-shelter-admin',
      shelters: orphans.map((c) => c.name),
    });
  }

  await createAuditLog({ action: 'user_account_deleted', actor: user, details: { uid } });

  const failed = [];
  for (const [name, run] of Object.entries(STEPS)) {
    try {
      await run(uid, user);
    } catch (err) {
      failed.push(name);
      logger.warn(`deleteAccountService.${name}`, { uid, err: String(err) });
    }
  }
  if (failed.length > 0) {
    await createAuditLog({ action: 'user_account_deleted_partial', actor: user, details: { uid, failed } }).catch(() => {});
  }

  // Sem `merge`: o documento inteiro é trocado, para não sobrar telefone, avisos
  // do aparelho, favoritos ou respostas de formulário. As rules exigem que
  // papel e bloqueio continuem iguais.
  const ref = doc(db, 'users', uid);
  const old = (await getDoc(ref)).data() || {};
  const keep = Object.fromEntries(['role', 'banned', 'banned_at', 'banned_reason']
    .filter((k) => old[k] !== undefined).map((k) => [k, old[k]]));
  await setDoc(ref, {
    ...keep,
    deleted: true,
    deleted_at: serverTimestamp(),
    full_name: ANONYMIZED_NAME,
    platform_name: ANONYMIZED_NAME,
    updated_at: serverTimestamp(),
  });

  await deletePublicProfile(uid);

  await deleteUser(auth.currentUser);
}

/** Etapas da exclusão, na ordem. Exportado para o teste. */
export const STEPS = {
  // ── O que está em aberto com outras pessoas ──
  async adoptionRequests(uid, user) {
    const open = (await listMyApplications(uid)).filter((a) => !isTerminal(a.status));
    for (const a of open) await cancelApplication(a.shelter_club_id, a.id, 'A pessoa excluiu a conta.', user);
    const interests = await mine('adoption_interests', 'user_id', uid);
    await writeAll(interests.filter((d) => d.data().status === 'pending'), remove);
  },
  async petsForAdoption(uid) {
    const pets = await mine('pets', 'owner_id', uid);
    await writeAll(
      pets.filter((d) => ['available', 'in_process'].includes(d.data().status)),
      rename({ status: 'unavailable', updated_at: serverTimestamp() }),
    );
  },
  async shelterTeams(uid, user) {
    for (const club of await listMyClubs(uid)) await leaveClub(club.id, user);
  },
  async communities(uid, user) {
    for (const d of await mine('community_members', 'user_id', uid)) {
      await removeCommunityMember(d.data().community_id, uid, user);
    }
  },

  // ── Nome no que foi publicado ──
  async communityPosts(uid) {
    const extra = { ...ANON_AUTHOR, deleted_by_user: true, updated_at: serverTimestamp() };
    for (const col of ['community_posts', 'community_forum_threads', 'community_forum_messages']) {
      await writeAll(await mine(col, 'author_id', uid), rename(extra));
    }
  },
  // As rules só aceitam texto, nome e foto nos comentários.
  comments: async (uid) => {
    for (const col of ['community_post_comments', 'club_post_comments']) {
      await writeAll(await mine(col, 'author_id', uid), rename(ANON_AUTHOR));
    }
  },
  shelterPosts: async (uid) => writeAll(await mine('club_posts', 'author_id', uid), rename(ANON_AUTHOR)),
  communityEvents: async (uid) => writeAll(
    await mine('community_events', 'created_by', uid),
    rename({ created_by_name: ANONYMIZED_NAME, updated_at: serverTimestamp() }),
  ),
  async conversations(uid) {
    const convs = (await getDocs(
      query(collection(db, 'conversations'), where('member_ids', 'array-contains', uid)),
    )).docs;
    for (const c of convs) {
      await writeAll(await mine(`conversations/${c.id}/messages`, 'sender_id', uid), rename(ANON_SENDER));
    }
    await writeAll(convs, (batch, d) => batch.update(d.ref, {
      members: (d.data().members || []).map((m) => (
        m.uid === uid ? { ...m, name: ANONYMIZED_NAME, photo_url: '' } : m)),
      updated_at: serverTimestamp(),
    }));
  },
  async shelterChats(uid) {
    const threads = await mine('club_chat_threads', 'user_id', uid);
    for (const t of threads) {
      await writeAll(await mine(`club_chat_threads/${t.id}/messages`, 'sender_id', uid), rename(ANON_SENDER));
    }
    await writeAll(threads, rename({
      user_name: ANONYMIZED_NAME, user_email: '', user_photo: '', updated_at: serverTimestamp(),
    }));
  },
  // Curtidas, presenças e avisos não são citados por ninguém: apagar basta.
  async traces(uid) {
    for (const col of ['community_post_likes', 'club_post_likes', 'community_event_rsvps', 'club_event_rsvps', 'notifications']) {
      await writeAll(await mine(col, 'user_id', uid), remove);
    }
  },

  // ── Voluntariado: o aceite do termo e as horas ficam, sem dados pessoais ──
  async volunteerProfile(uid) {
    const ref = doc(db, 'users', uid, 'volunteer_profile', 'main');
    if (!(await getDoc(ref)).exists()) return;
    await setDoc(ref, {
      deleted_at: serverTimestamp(),
      notes: null,
      availability: [],
      radius_km: null,
      transport_available: false,
      has_vehicle: false,
      anonymized_at: serverTimestamp(),
      pseudonym_uid: `pseudonym_${uid.slice(0, 16)}`,
      updated_at: serverTimestamp(),
    }, { merge: true });
  },
  async volunteerTeams(uid) {
    // orderBy usa o índice de grupo que já existe; sem ele a consulta é recusada.
    const rosters = (await getDocs(
      query(collectionGroup(db, 'volunteers'), where('volunteer_uid', '==', uid), orderBy('volunteer_name')),
    )).docs;
    const now = new Date().toISOString();
    // Horas antes da equipe: quem já saiu da lista não consegue mais alterá-las.
    for (const d of rosters) {
      await writeAll(
        await mine(`clubs/${d.ref.path.split('/')[1]}/volunteer_participations`, 'volunteer_uid', uid),
        rename({ volunteer_name: ANONYMIZED_NAME, updated_at: serverTimestamp() }),
      );
    }
    await writeAll(rosters, rename({
      status: 'left',
      left_reason: LEFT_REASON_ACCOUNT_DELETED,
      left_at: now,
      volunteer_email: null,
      volunteer_phone: null,
      volunteer_photo_url: null,
      signature_text: null,
      volunteer_name: ANONYMIZED_NAME,
      deleted_at: now,
      anonymized_at: now,
      pseudonym_uid: `pseudonym_${uid.slice(0, 16)}`,
      updated_at: serverTimestamp(),
    }));
  },

  // ── Padrinhos: encerra; os meses pagos ficam, sem dados pessoais ──
  async godparent(uid) {
    const pledges = (await getDocs(
      query(collectionGroup(db, 'godparents'), where('user_uid', '==', uid), orderBy('name')),
    )).docs;
    await writeAll(pledges, rename({
      status: 'ended', name: ANONYMIZED_NAME, phone: '', updated_by: uid, updated_at_ms: Date.now(),
    }));
  },

  // ── Perfil ──
  async privateProfile(uid) {
    await deleteDoc(doc(db, 'pet_radars', uid));
    for (const sub of ['adopter_profile', 'donor_profile', 'prefs']) {
      await writeAll((await getDocs(collection(db, 'users', uid, sub))).docs, remove);
    }
  },
};
