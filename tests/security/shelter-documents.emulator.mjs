/**
 * Documentos do abrigo (`clubs/{id}/documents`) contra o firestore.rules de
 * verdade. O payload espelha `shelterDocumentsService.js`.
 *
 *   npx firebase emulators:exec --only firestore --project demo-viralata \
 *     "node tests/security/shelter-documents.emulator.mjs"
 */
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { as, finish, no, ok } from './emulator.mjs';

const root = as('root');
const [dona, equipe, ana] = ['dona', 'equipe', 'ana'].map(as);
for (const u of ['dona', 'equipe', 'ana']) await setDoc(doc(root, `users/${u}`), { role: 'user' });
await setDoc(doc(root, 'clubs/s1'), { id: 's1', created_by: 'dona', member_count: 2 });
await setDoc(doc(root, 'club_members/s1_equipe'), { club_id: 's1', user_id: 'equipe', role: 'member' });

const ref = (db, id) => doc(db, `clubs/s1/documents/${id}`);
const text = (more = {}) => ({
  title: 'Regras para adotar', body: 'Um texto com mais de vinte letras.', published: true, for_adopters: true,
  club_id: 's1', updated_by: 'dona', updated_at_ms: 1, created_at_ms: 1, ...more,
});

await ok('administração publica', () => setDoc(ref(dona, 'd1'), text()));
await ok('administração guarda rascunho', () => setDoc(ref(dona, 'd2'), text({ published: false, for_adopters: false })));
await no('equipe sem ser administração escreve', () => setDoc(ref(equipe, 'd3'), text({ updated_by: 'equipe' })));
await no('pessoa de fora escreve', () => setDoc(ref(ana, 'd3'), text({ updated_by: 'ana' })));
await no('campo desconhecido', () => setDoc(ref(dona, 'd3'), text({ html: '<b>x</b>' })));
await no('texto curto demais', () => setDoc(ref(dona, 'd3'), text({ body: 'curto' })));
await no('em nome de outra pessoa', () => setDoc(ref(dona, 'd3'), text({ updated_by: 'ana' })));
await ok('qualquer pessoa lê o publicado', () => getDoc(ref(ana, 'd1')));
await no('qualquer pessoa lê o rascunho', () => getDoc(ref(ana, 'd2')));
await ok('qualquer pessoa lista os publicados', async () => {
  const { size } = await getDocs(query(collection(ana, 'clubs/s1/documents'), where('published', '==', true)));
  if (size !== 1) throw new Error(`vieram ${size}`);
});
await no('qualquer pessoa lista tudo', () => getDocs(collection(ana, 'clubs/s1/documents')));
await ok('administração lista tudo', async () => {
  const { size } = await getDocs(collection(dona, 'clubs/s1/documents'));
  if (size !== 2) throw new Error(`vieram ${size}`);
});
await no('pessoa de fora apaga', () => deleteDoc(ref(ana, 'd1')));
await ok('administração apaga', () => deleteDoc(ref(dona, 'd2')));

finish();
