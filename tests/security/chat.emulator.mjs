/**
 * Conversas (`conversations` e `club_chat_threads`) contra o firestore.rules de
 * verdade. Os payloads espelham `chatService.js` e `clubChatService.js`.
 *
 *   npx firebase emulators:exec --only firestore --project demo-viralata \
 *     "node tests/security/chat.emulator.mjs"
 */
import { arrayRemove, arrayUnion, deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { as, finish, no, ok } from './emulator.mjs';

const root = as('root');
const [ana, bia, caio, dona] = ['ana', 'bia', 'caio', 'dona'].map(as);
for (const u of ['ana', 'bia', 'caio', 'dona']) await setDoc(doc(root, `users/${u}`), { role: 'user' });
await setDoc(doc(root, 'clubs/s1'), { id: 's1', created_by: 'dona', member_count: 1 });
await setDoc(doc(root, 'club_members/s1_dona'), { club_id: 's1', user_id: 'dona', role: 'owner' });

const person = (uid) => ({ uid, name: uid, photo_url: '' });
const group = (db) => doc(db, 'conversations/g1');
const message = (db, id, conversation = 'conversations/g1') => doc(db, `${conversation}/messages/${id}`);
const text = (uid, more = {}) => ({ sender_id: uid, sender_name: uid, text: 'Oi', attachments: [], edited: false, created_at_ms: 1, created_at: serverTimestamp(), ...more });

console.log('== grupo');
await ok('criar', () => setDoc(group(ana), { type: 'group', title: 'Mutirão', member_ids: ['ana', 'bia'], members: [person('ana'), person('bia')], created_by: 'ana', hidden_for: [] }));
await ok('escrever', () => setDoc(message(ana, 'm1'), text('ana')));
await no('escrever em nome de outra pessoa', () => setDoc(message(ana, 'm2'), text('bia')));
await no('quem não participa escreve', () => setDoc(message(caio, 'm2'), text('caio')));
await no('quem não participa lê', () => getDoc(message(caio, 'm1')));
await ok('marcar como lida', () => updateDoc(group(bia), { 'read_at_ms.bia': 5 }));
await ok('editar a própria mensagem', () => updateDoc(message(ana, 'm1'), { text: 'Olá', edited: true }));
await no('editar a mensagem de outra pessoa', () => updateDoc(message(bia, 'm1'), { text: 'x' }));
await no('passar a mensagem para outra pessoa', () => updateDoc(message(ana, 'm1'), { sender_id: 'bia' }));
await no('apagar a mensagem de outra pessoa', () => deleteDoc(message(bia, 'm1')));
await ok('apagar a própria mensagem', () => deleteDoc(message(ana, 'm1')));
await no('tirar outra pessoa do grupo', () => updateDoc(group(ana), { member_ids: ['ana'], members: [person('ana')] }));
await no('colocar alguém no grupo', () => updateDoc(group(ana), { member_ids: ['ana', 'bia', 'caio'], members: [] }));
await no('bloquear dentro do grupo', () => updateDoc(group(bia), { blocked_by: arrayUnion('bia') }));
await no('virar conversa de duas pessoas', () => updateDoc(group(bia), { type: 'direct' }));
await no('sair mudando o nome do grupo', () => updateDoc(group(bia), { member_ids: ['ana'], members: [person('ana')], title: 'x' }));
await no('apagar o grupo com gente dentro', () => deleteDoc(group(bia)));
await ok('sair do grupo', () => updateDoc(group(bia), { member_ids: ['ana'], members: [person('ana')], updated_at: serverTimestamp() }));
await no('quem saiu continua lendo', () => getDoc(group(bia)));
await ok('a última pessoa apaga o grupo', () => deleteDoc(group(ana)));

console.log('== bloqueio na conversa de duas pessoas');
const direct = (db) => doc(db, 'conversations/dm_ana__bia');
const inDirect = (db, id) => message(db, id, 'conversations/dm_ana__bia');
const directData = { type: 'direct', member_ids: ['ana', 'bia'], members: [person('ana'), person('bia')], created_by: 'ana', hidden_for: [] };
await no('criar já bloqueando', () => setDoc(direct(ana), { ...directData, blocked_by: ['bia'] }));
await ok('criar', () => setDoc(direct(ana), directData));
await ok('escrever', () => setDoc(inDirect(ana, 'm1'), text('ana')));
await no('bloquear em nome da outra pessoa', () => updateDoc(direct(ana), { blocked_by: arrayUnion('bia') }));
await no('quem não participa bloqueia', () => updateDoc(direct(caio), { blocked_by: arrayUnion('caio') }));
await ok('bloquear', () => updateDoc(direct(bia), { blocked_by: arrayUnion('bia') }));
await no('quem foi bloqueado escreve', () => setDoc(inDirect(ana, 'm2'), text('ana')));
await no('quem foi bloqueado escreve editando', () => updateDoc(inDirect(ana, 'm1'), { text: 'x', edited: true }));
await no('quem foi bloqueado se desbloqueia', () => updateDoc(direct(ana), { blocked_by: arrayRemove('bia') }));
await no('quem bloqueou escreve sem desbloquear', () => setDoc(inDirect(bia, 'm2'), text('bia')));
await ok('as duas continuam lendo', async () => { await getDoc(inDirect(ana, 'm1')); await getDoc(inDirect(bia, 'm1')); });
await ok('marcar como lida e tirar da lista', () => updateDoc(direct(ana), { 'read_at_ms.ana': 2, hidden_for: ['ana'] }));
await ok('excluir a conta tira nome e foto', () => updateDoc(inDirect(ana, 'm1'), { sender_name: 'Conta excluída', sender_photo: '' }));
await ok('desbloquear', () => updateDoc(direct(bia), { blocked_by: arrayRemove('bia') }));
await ok('escrever de novo', () => setDoc(inDirect(ana, 'm3'), text('ana')));

console.log('== conversa com o abrigo');
const thread = (db) => doc(db, 'club_chat_threads/s1_ana');
const inThread = (db, id) => message(db, id, 'club_chat_threads/s1_ana');
await ok('abrir', () => setDoc(thread(ana), { club_id: 's1', club_name: 'Abrigo', user_id: 'ana', user_name: 'Ana', status: 'open', last_message: '' }));
await ok('pessoa escreve', () => setDoc(inThread(ana, 'm1'), text('ana')));
await ok('resumo e leitura', () => updateDoc(thread(ana), { last_message: 'Oi', last_message_at_ms: 1, last_message_sender_id: 'ana', 'read_at_ms.ana': 1, status: 'open' }));
await ok('equipe responde', () => setDoc(inThread(dona, 'm2'), text('dona', { sender_role: 'ong_member' })));
await no('outra pessoa lê', () => getDoc(inThread(bia, 'm2')));
await ok('apagar o conteúdo e os anexos da própria mensagem', () => updateDoc(inThread(ana, 'm1'), { text: '', attachments: [], deleted: true, updated_at: serverTimestamp() }));
await no('pessoa apaga a resposta da equipe', () => updateDoc(inThread(ana, 'm2'), { text: '', deleted: true }));
await no('pessoa muda o abrigo da conversa', () => updateDoc(thread(ana), { club_id: 's2' }));
await ok('equipe encerra', () => updateDoc(thread(dona), { status: 'closed', updated_at: serverTimestamp() }));

finish();
