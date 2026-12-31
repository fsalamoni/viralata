/**
 * Entrada em abrigos (`club_members`) contra o firestore.rules de verdade.
 * Os payloads espelham `clubService.js`. Precisa do emulador do Firestore:
 *
 *   npx firebase emulators:exec --only firestore --project demo-viralata \
 *     "node tests/security/club-members.emulator.mjs"
 */
import {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
  collection, query, where, writeBatch, increment, serverTimestamp,
} from 'firebase/firestore';
import { as, finish, no, ok } from './emulator.mjs';

const root = as('root');
const dona = as('dona');
const users = Object.fromEntries(['ana', 'bia', 'caio', 'davi', 'intruso'].map((u) => [u, as(u)]));
const { ana, bia, caio, davi, intruso } = users;
for (const u of ['dona', ...Object.keys(users)]) await setDoc(doc(root, `users/${u}`), { role: 'user' });

const member = (club, uid, extra = {}) => ({ club_id: club, user_id: uid, user_name: uid, user_email: '', photo_url: '', role: 'member', joined_at: serverTimestamp(), ...extra });
const request = (club, uid, extra = {}) => ({ id: `${club}_${uid}`, club_id: club, user_id: uid, status: 'pending', updated_at: serverTimestamp(), ...extra });
const invite = (club, uid, by, extra = {}) => ({ id: `${club}_${uid}`, club_id: club, user_id: uid, status: 'pending', invited_by: by, updated_at: serverTimestamp(), ...extra });
const M = (db, club, uid) => doc(db, 'club_members', `${club}_${uid}`);
const R = (db, club, uid) => doc(db, 'club_join_requests', `${club}_${uid}`);
const I = (db, club, uid) => doc(db, 'club_member_invites', `${club}_${uid}`);
const C = (db, code) => doc(db, 'club_invite_codes', code);
const createClub = (db, club, uid) => {
  const b = writeBatch(db);
  b.set(doc(db, 'clubs', club), { id: club, created_by: uid, member_count: 1 });
  b.set(M(db, club, uid), member(club, uid, { role: 'admin' }));
  return b.commit();
};
const joinByCode = (db, club, uid, code) => {
  const b = writeBatch(db);
  b.set(R(db, club, uid), request(club, uid, { status: 'approved', invite_code: code }));
  b.set(M(db, club, uid), member(club, uid));
  b.update(doc(db, 'clubs', club), { member_count: increment(1), updated_at: serverTimestamp() });
  return b.commit();
};

console.log('== o que precisa continuar funcionando');
await createClub(root, 'c1', 'dona');
await ok('admin cria código', () => setDoc(C(dona, 'ABCD2345'), { club_id: 'c1', created_by: 'dona' }));
await ok('admin consulta o código do abrigo', () => getDocs(query(collection(dona, 'club_invite_codes'), where('club_id', '==', 'c1'))));
await ok('quem tem o código encontra o abrigo', () => getDoc(C(ana, 'ABCD2345')));
await ok('entrar com o código', () => joinByCode(ana, 'c1', 'ana', 'ABCD2345'));
await ok('admin convida', () => setDoc(I(dona, 'c1', 'bia'), invite('c1', 'bia', 'dona')));
await ok('convidado aceita: vira membro', () => setDoc(M(bia, 'c1', 'bia'), member('c1', 'bia')));
await ok('convidado aceita: convite aceito', () => updateDoc(I(bia, 'c1', 'bia'), { status: 'accepted', updated_at: serverTimestamp() }));
await ok('convidado aceita: contador', () => updateDoc(doc(bia, 'clubs', 'c1'), { member_count: increment(1), updated_at: serverTimestamp() }));
await ok('pedir para entrar', () => setDoc(R(caio, 'c1', 'caio'), request('c1', 'caio')));
await ok('admin aprova: cria o membro', () => setDoc(M(dona, 'c1', 'caio'), member('c1', 'caio')));
await ok('admin aprova: pedido aprovado', () => updateDoc(R(dona, 'c1', 'caio'), { status: 'approved', responded_by: 'dona' }));
await ok('admin convida quem vai recusar', () => setDoc(I(dona, 'c1', 'davi'), invite('c1', 'davi', 'dona')));
await ok('convidado recusa', () => updateDoc(I(davi, 'c1', 'davi'), { status: 'declined', updated_at: serverTimestamp() }));
await no('quem recusou não entra pelo convite recusado', () => setDoc(M(davi, 'c1', 'davi'), member('c1', 'davi')));
await ok('admin convida de novo', () => setDoc(I(dona, 'c1', 'davi'), invite('c1', 'davi', 'dona')));
await ok('admin cancela o convite', () => deleteDoc(I(dona, 'c1', 'davi')));
await ok('membro edita a própria bio', () => updateDoc(M(bia, 'c1', 'bia'), { bio: 'oi', updated_at: serverTimestamp() }));
await ok('admin dá permissão', () => updateDoc(M(dona, 'c1', 'bia'), { permissions: { animals: true } }));
await ok('admin promove', () => updateDoc(M(dona, 'c1', 'bia'), { role: 'admin' }));
await ok('membro sai', () => deleteDoc(M(caio, 'c1', 'caio')));
await ok('quem saiu pede para voltar', () => setDoc(R(caio, 'c1', 'caio'), request('c1', 'caio')));

console.log('== o que não pode passar');
await no('entrar sem convite nem código', () => setDoc(M(intruso, 'c1', 'intruso'), member('c1', 'intruso')));
await no('entrar com código inventado', () => joinByCode(intruso, 'c1', 'intruso', 'ZZZZ9999'));
await no('entrar só com pedido pendente', async () => {
  await setDoc(R(intruso, 'c1', 'intruso'), request('c1', 'intruso'));
  await setDoc(M(intruso, 'c1', 'intruso'), member('c1', 'intruso'));
});
await no('aprovar o próprio pedido', () => updateDoc(R(intruso, 'c1', 'intruso'), { status: 'approved' }));
await no('listar os códigos', () => getDocs(collection(intruso, 'club_invite_codes')));
await no('membro comum lista o código do abrigo', () => getDocs(query(collection(ana, 'club_invite_codes'), where('club_id', '==', 'c1'))));
await no('criar código para abrigo alheio', () => setDoc(C(intruso, 'INTR2345'), { club_id: 'c1', created_by: 'intruso' }));
await no('convidar a si mesmo', () => setDoc(I(intruso, 'c1', 'intruso'), invite('c1', 'intruso', 'intruso')));

await createClub(root, 'c2', 'intruso');
await setDoc(C(intruso, 'MEUC2345'), { club_id: 'c2', created_by: 'intruso' });
await no('usar o código do próprio abrigo em outro', () => joinByCode(intruso, 'c1', 'intruso', 'MEUC2345'));
await no('redirecionar o próprio código', () => updateDoc(C(intruso, 'MEUC2345'), { club_id: 'c1' }));
await no('id de um abrigo com conteúdo de outro (admin)', () => setDoc(M(intruso, 'c1', 'intruso'), member('c2', 'intruso', { role: 'admin' })));
await no('id de um abrigo com conteúdo de outro (permissões)', () => setDoc(M(intruso, 'c1', 'intruso'), member('c2', 'intruso', { permissions: { finance: true } })));
await no('convite com id de outro abrigo', () => setDoc(I(intruso, 'c1', 'intruso'), invite('c2', 'intruso', 'intruso')));
await no('pedido com id de outro abrigo', () => setDoc(R(intruso, 'c1', 'x'), request('c2', 'intruso')));

await setDoc(I(root, 'c2', 'ana'), invite('c2', 'ana', 'intruso'));
await no('convidado troca o abrigo do convite', () => updateDoc(I(ana, 'c2', 'ana'), { club_id: 'c1' }));
await setDoc(M(root, 'c2', 'davi'), member('c2', 'davi'));
await no('admin troca o abrigo de um vínculo', () => updateDoc(M(intruso, 'c2', 'davi'), { club_id: 'c1' }));
await no('membro comum se promove', () => updateDoc(M(ana, 'c1', 'ana'), { role: 'admin' }));
await no('reabrir convite já aceito', () => updateDoc(I(bia, 'c1', 'bia'), { status: 'pending' }));

await ok('admin gera outro código', () => deleteDoc(C(dona, 'ABCD2345')));
await no('código antigo deixa de valer', () => joinByCode(davi, 'c1', 'davi', 'ABCD2345'));

await setDoc(doc(root, 'clubs/org_sp'), { created_by: 'dona' });
await createClub(root, 'org', 'intruso');
await no('ID ambíguo com `_`', () => setDoc(doc(intruso, 'club_members/org_sp_intruso'), member('org', 'sp_intruso', { role: 'admin' })));

console.log('== id de abrigo ou animal excluído não volta para outra conta');
const [clara, marcos] = [as('claraUid0001'), as('marcosUid0001')];
const pet = (owner, extra = {}) => ({ title: 'Mel', owner_id: owner, owner_type: 'user', ...extra });
await ok('criar abrigo', () => createClub(clara, 'claraUidAbrigo000001', 'claraUid0001'));
await ok('criar animal', () => setDoc(doc(clara, 'pets/claraUidAnimal000001'), pet('claraUid0001')));
await ok('criar animal no abrigo', () => setDoc(doc(clara, 'pets/claraUidAnimal000002'), pet('claraUidAbrigo000001', { owner_type: 'organization' })));
await ok('excluir o animal', () => deleteDoc(doc(clara, 'pets/claraUidAnimal000001')));
await ok('excluir o abrigo', () => deleteDoc(doc(clara, 'clubs/claraUidAbrigo000001')));
await no('outra conta recria o abrigo', () => createClub(marcos, 'claraUidAbrigo000001', 'marcosUid0001'));
await no('outra conta recria o animal', () => setDoc(doc(marcos, 'pets/claraUidAnimal000001'), pet('marcosUid0001')));
await no('outra conta recria um id antigo, sem prefixo', () => createClub(marcos, 'Zq81kdPw0sLm3nXyT7ab', 'marcosUid0001'));
await no('id curto', () => setDoc(doc(marcos, 'pets/mel'), pet('marcosUid0001')));

console.log('== comunidades (mesma ideia, entrada aberta)');
const CM = (db, com, uid) => doc(db, 'community_members', `${com}_${uid}`);
const comMember = (com, uid, role = 'member') => ({ community_id: com, user_id: uid, role, joined_at: serverTimestamp() });
await setDoc(doc(root, 'communities/k1'), { id: 'k1', owner_id: 'dona', member_count: 1 });
await setDoc(doc(root, 'communities/k2'), { id: 'k2', owner_id: 'intruso', member_count: 1 });
await ok('dono grava o próprio vínculo de admin', () => setDoc(CM(dona, 'k1', 'dona'), comMember('k1', 'dona', 'admin')));
await ok('qualquer pessoa entra como membro', () => setDoc(CM(ana, 'k1', 'ana'), comMember('k1', 'ana')));
await ok('admin promove membro', () => updateDoc(CM(dona, 'k1', 'ana'), { role: 'admin' }));
await no('entrar já como admin', () => setDoc(CM(intruso, 'k1', 'intruso'), comMember('k1', 'intruso', 'admin')));
await no('id de uma comunidade com conteúdo de outra', () => setDoc(CM(intruso, 'k1', 'intruso'), comMember('k2', 'intruso', 'admin')));

console.log('== comunidades: mural, conversas e eventos');
const post = (com, uid) => ({ community_id: com, author_id: uid, text: 'oi', comments_count: 0, likes_count: 0, created_at: serverTimestamp() });
const event = (com, uid) => ({ community_id: com, created_by: uid, title: 'Passeio', starts_at: '2030-01-01T10:00:00Z', created_at: serverTimestamp() });
await ok('entrar como participante', () => setDoc(CM(bia, 'k1', 'bia'), comMember('k1', 'bia')));
await no('participante sem a tarefa publica', () => setDoc(doc(bia, 'community_posts/p1'), post('k1', 'bia')));
await no('participante sem a tarefa marca evento', () => setDoc(doc(bia, 'community_events/e1'), event('k1', 'bia')));
await no('participante se dá a tarefa', () => updateDoc(CM(bia, 'k1', 'bia'), { permissions: { feed: true } }));
await ok('quem administra dá a tarefa', () => updateDoc(CM(ana, 'k1', 'bia'), { permissions: { feed: true, events: true } }));
await ok('com a tarefa, publica', () => setDoc(doc(bia, 'community_posts/p1'), post('k1', 'bia')));
await ok('com a tarefa, marca evento', () => setDoc(doc(bia, 'community_events/e1'), event('k1', 'bia')));
await no('publicar em nome de outra pessoa', () => setDoc(doc(bia, 'community_posts/p2'), post('k1', 'ana')));
await no('mudar a publicação para outra comunidade', () => updateDoc(doc(bia, 'community_posts/p1'), { community_id: 'k2' }));
await ok('de fora comenta', () => setDoc(doc(caio, 'community_post_comments/c1'), { post_id: 'p1', author_id: 'caio', text: 'oi', created_at: serverTimestamp() }));
await no('de fora apaga comentário alheio', () => deleteDoc(doc(davi, 'community_post_comments/c1')));
await ok('quem publicou apaga comentário na própria publicação', () => deleteDoc(doc(bia, 'community_post_comments/c1')));
await no('de fora abre conversa', () => setDoc(doc(caio, 'community_forum_threads/t1'), { community_id: 'k1', author_id: 'caio', title: 'oi' }));
await ok('participante abre conversa', () => setDoc(doc(bia, 'community_forum_threads/t1'), { community_id: 'k1', author_id: 'bia', title: 'oi', messages_count: 0 }));
await no('de fora responde', () => setDoc(doc(caio, 'community_forum_messages/m1'), { thread_id: 't1', author_id: 'caio', text: 'oi' }));
await ok('quem administra responde', () => setDoc(doc(ana, 'community_forum_messages/m1'), { thread_id: 't1', author_id: 'ana', text: 'oi' }));
await ok('quem administra muda os dados', () => updateDoc(doc(ana, 'communities/k1'), { name: 'Turma' }));
await no('quem administra muda o dono ou se põe em destaque', () => updateDoc(doc(ana, 'communities/k1'), { owner_id: 'ana', featured: true }));
await no('quem administra exclui a comunidade', () => deleteDoc(doc(ana, 'communities/k1')));
await ok('quem administra apaga publicação de outra pessoa', () => deleteDoc(doc(ana, 'community_posts/p1')));
await ok('quem criou exclui a comunidade', () => deleteDoc(doc(dona, 'communities/k1')));

finish();
