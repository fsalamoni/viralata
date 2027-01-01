/**
 * Entrada da administração com justificativa, contra o firestore.rules de
 * verdade. Os payloads espelham `adminEntryService.js`.
 *
 *   npx firebase emulators:exec --only firestore --project demo-viralata \
 *     "node tests/security/admin-entry.emulator.mjs"
 */
import { readFileSync } from 'node:fs';
import {
  collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, orderBy, query, serverTimestamp, setDoc, Timestamp,
  updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { as, finish, no, ok } from './emulator.mjs';

const ownerEmail = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8').match(/email\.lower\(\) == '([^']+)'/)[1];
const root = as('root');
const master = as('master', { email: ownerEmail });
// Tem o papel, mas não é o dono da plataforma.
const papel = as('papel', { email: 'outra@exemplo.com' });
const [dona, ana] = ['dona', 'ana'].map((u) => as(u));
const put = (path, data) => setDoc(doc(root, path), data);
for (const [u, role] of [['master', 'platform_admin'], ['papel', 'platform_admin'], ['dona', 'user'], ['ana', 'user']]) {
  await put(`users/${u}`, { role });
}
for (const c of ['s1', 's2']) await put(`clubs/${c}`, { id: c, name: c, created_by: 'dona', member_count: 1 });
await put('club_members/s1_dona', { club_id: 's1', user_id: 'dona', role: 'owner' });
await put('communities/k1', { name: 'k1', owner_id: 'dona', visibility: 'public' });
await put('communities/k2', { name: 'k2', owner_id: 'dona', visibility: 'public' });
await put('community_members/k1_ana', { community_id: 'k1', user_id: 'ana', role: 'member' });

const sub = {
  adoption_workflow: { applicant_uid: 'ana' },
  adoption_notes: { text: 'x' },
  post_adoption: { adopter_uid: 'ana' },
  fosters: { foster_uid: 'ana' },
  exhibitions: { title: 'x' },
  volunteers: { volunteer_uid: 'ana' },
  volunteer_participations: { volunteer_uid: 'ana' },
  onboarding: { user_id: 'ana' },
  contracts: { adopter_uid: 'ana' },
  interviews: { applicant_uid: 'ana' },
  documents: { published: false },
  announcements: { body: 'x' },
};
const top = {
  club_ledger: { amount: 1 },
  club_join_requests: { user_id: 'ana' },
  club_member_invites: { user_id: 'ana' },
  club_events: { title: 'x', visibility: 'invite', created_by: 'dona' },
  club_event_rsvps: { user_id: 'ana', event_id: 'e' },
  club_donation_receipts: { user_id: 'ana' },
  club_forum_threads: { author_id: 'dona' },
};
const own = { ombud_reports: { status: 'new' } };
for (const [c, data] of Object.entries({ ...sub, ...own })) await put(`clubs/s1/${c}/x1`, { club_id: 's1', shelter_id: 's1', ...data });
for (const [c, data] of Object.entries(top)) await put(`${c}/x1`, { club_id: 's1', ...data });
await put('club_chat_threads/t1', { club_id: 's1', user_id: 'ana' });
await put('club_chat_threads/t1/messages/m1', { sender_id: 'ana', text: 'oi' });
for (const c of ['adopter_profile', 'donor_profile', 'terms_acceptances']) await put(`users/ana/${c}/x1`, { user_uid: 'ana' });

const WHY = 'Abrigo pediu ajuda para arrumar o cadastro.';
const session = (db, uid, kind, id) => doc(db, `admin_access_sessions/${uid}_${kind}_${id}`);
const open = (db, uid, kind, id, { log = {}, sess = {}, only } = {}) => {
  const ref = doc(collection(db, 'admin_access_logs'));
  const batch = writeBatch(db);
  if (only !== 'session') {
    batch.set(ref, {
      admin_uid: uid, admin_name: 'Master', target_kind: kind, target_id: id, target_name: id,
      reason_category: 'support', reason_text: WHY, started_at: serverTimestamp(), ended_at: null, ...log,
    });
  }
  if (only !== 'log') {
    batch.set(session(db, uid, kind, id), {
      admin_uid: uid, target_kind: kind, target_id: id, target_name: id, log_id: ref.id, started_at: serverTimestamp(), ...sess,
    });
  }
  return batch.commit().then(() => ref.id);
};
const inside = async (rule, db, label) => {
  for (const c of Object.keys(sub)) await rule(`${label}: lê ${c}`, () => getDoc(doc(db, `clubs/s1/${c}/x1`)));
  for (const c of Object.keys(top)) await rule(`${label}: lê ${c}`, () => getDoc(doc(db, `${c}/x1`)));
  await rule(`${label}: lista pedidos do abrigo`, () => getDocs(collection(db, 'clubs/s1/adoption_workflow')));
  await rule(`${label}: muda os dados do abrigo`, () => updateDoc(doc(db, 'clubs/s1'), { name: label }));
};
const never = async (db, label) => {
  await no(`${label}: lê a conversa`, () => getDoc(doc(db, 'club_chat_threads/t1')));
  await no(`${label}: lê as mensagens`, () => getDocs(collection(db, 'club_chat_threads/t1/messages')));
  await no(`${label}: lista a ouvidoria`, () => getDocs(collection(db, 'clubs/s1/ombud_reports')));
};

for (const [uid, db] of [['ana', ana], ['master', master]]) {
  await put(`users/${uid}/terms_acceptances/x2`, { user_uid: uid, accepted_at: Timestamp.now() });
  await ok(`${uid}: lista os próprios aceites`, async () => {
    const { size } = await getDocs(query(collection(db, `users/${uid}/terms_acceptances`), orderBy('accepted_at', 'desc')));
    if (size !== 1) throw new Error(`vieram ${size}`);
  });
}
await inside(no, master, 'sem acesso');
await never(master, 'sem acesso');
await ok('sem acesso: cuida da lista pública', () => updateDoc(doc(master, 'clubs/s1'), { featured: true, updated_at: serverTimestamp() }));
for (const c of ['adopter_profile', 'donor_profile', 'terms_acceptances']) {
  await no(`sem acesso: lê ${c} da pessoa`, () => getDoc(doc(master, `users/ana/${c}/x1`)));
}
await no('sem acesso: pedidos da pessoa', () => getDocs(query(collectionGroup(master, 'adoption_workflow'), where('applicant_uid', '==', 'ana'))));
await no('sem acesso: muda o papel em comunidade', () => updateDoc(doc(master, 'community_members/k1_ana'), { role: 'admin' }));

await no('abre sem registro', () => open(master, 'master', 'club', 's1', { only: 'session' }));
await no('registra sem abrir', () => open(master, 'master', 'club', 's1', { only: 'log' }));
await no('motivo curto', () => open(master, 'master', 'club', 's1', { log: { reason_text: 'porque sim' } }));
await no('categoria inventada', () => open(master, 'master', 'club', 's1', { log: { reason_category: 'x' } }));
await no('registro de outro abrigo', () => open(master, 'master', 'club', 's1', { log: { target_id: 's2' } }));
await no('hora inventada', () => open(master, 'master', 'club', 's1', { sess: { started_at: Timestamp.fromMillis(Date.now() + 9e6) } }));
await no('em nome de outra pessoa', () => open(master, 'dona', 'club', 's1'));
await no('quem só tem o papel abre', () => open(papel, 'papel', 'club', 's1'));
await no('pessoa comum abre', () => open(ana, 'ana', 'club', 's1'));
await no('dona de abrigo abre outro', () => open(dona, 'dona', 'club', 's2'));

let logId;
await ok('abre com justificativa', async () => { logId = await open(master, 'master', 'club', 's1'); });
await ok('lista os próprios acessos abertos', () => getDocs(query(collection(master, 'admin_access_sessions'), where('admin_uid', '==', 'master'))));
await ok('confere um acesso que não existe', () => getDoc(session(master, 'master', 'club', 's2')));
await inside(ok, master, 'com acesso');
await never(master, 'com acesso');
await no('com acesso: muda outro abrigo', () => updateDoc(doc(master, 'clubs/s2'), { name: 'x' }));
await no('com acesso: se inclui na equipe', () => setDoc(doc(master, 'club_members/s1_master'), { club_id: 's1', user_id: 'master', role: 'admin' }));
await no('com acesso: troca a dona', () => updateDoc(doc(master, 'clubs/s1'), { created_by: 'master' }));
await no('quem só tem o papel aproveita', () => getDoc(doc(papel, 'clubs/s1/adoption_notes/x1')));
await no('pessoa comum lê o registro', () => getDoc(doc(ana, `admin_access_logs/${logId}`)));
await no('altera o motivo', () => updateDoc(doc(master, `admin_access_logs/${logId}`), { reason_text: `${WHY} x` }));
await no('apaga o registro', () => deleteDoc(doc(master, `admin_access_logs/${logId}`)));
await no('marca o fim sem encerrar', () => updateDoc(doc(master, `admin_access_logs/${logId}`), { ended_at: serverTimestamp() }));
await no('renova sem registro novo', () => updateDoc(session(master, 'master', 'club', 's1'), { started_at: serverTimestamp() }));
await ok('encerra', () => {
  const batch = writeBatch(master);
  batch.delete(session(master, 'master', 'club', 's1'));
  batch.update(doc(master, `admin_access_logs/${logId}`), { ended_at: serverTimestamp() });
  return batch.commit();
});
await inside(no, master, 'encerrado');
await no('marca o fim duas vezes', () => updateDoc(doc(master, `admin_access_logs/${logId}`), { ended_at: serverTimestamp() }));

// Acesso vencido: gravado por fora, com a hora de 61 minutos atrás.
await put('admin_access_sessions/master_club_s1', { admin_uid: 'master', target_kind: 'club', target_id: 's1', started_at: Timestamp.fromMillis(Date.now() - 61 * 60000) });
await inside(no, master, 'vencido');
await ok('abre de novo por cima do vencido', () => open(master, 'master', 'club', 's1'));

await ok('abre uma comunidade', () => open(master, 'master', 'community', 'k1'));
await ok('com acesso: muda o papel em comunidade', () => updateDoc(doc(master, 'community_members/k1_ana'), { role: 'admin' }));
await no('com acesso: se inclui na comunidade', () => setDoc(doc(master, 'community_members/k1_master'), { community_id: 'k1', user_id: 'master', role: 'admin' }));
await no('com acesso: mexe em outra comunidade', () => setDoc(doc(master, 'community_members/k2_ana'), { community_id: 'k2', user_id: 'ana', role: 'admin' }));

await ok('abre uma pessoa', () => open(master, 'master', 'user', 'ana'));
for (const c of ['adopter_profile', 'donor_profile', 'terms_acceptances']) {
  await ok(`com acesso: lê ${c} da pessoa`, () => getDoc(doc(master, `users/ana/${c}/x1`)));
}
await ok('com acesso: pedidos da pessoa', () => getDocs(query(collectionGroup(master, 'adoption_workflow'), where('applicant_uid', '==', 'ana'))));
await no('com acesso: pedidos de outra pessoa', () => getDocs(query(collectionGroup(master, 'adoption_workflow'), where('applicant_uid', '==', 'dona'))));

await inside(ok, dona, 'dona do abrigo');
await ok('dona do abrigo: lê a conversa', () => getDoc(doc(dona, 'club_chat_threads/t1')));
await ok('dona do abrigo: lista a ouvidoria', () => getDocs(collection(dona, 'clubs/s1/ombud_reports')));

finish();
