/**
 * Quem pode criar abrigo e comunidade (Funções e permissões), contra o
 * firestore.rules de verdade.
 *
 *   npx firebase emulators:exec --only firestore --project demo-viralata \
 *     "node tests/security/roles.emulator.mjs"
 */
import { deleteDoc, doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { as, finish, no, ok } from './emulator.mjs';

const root = as('root');
const db = { master: as('master-uid'), ana: as('ana-uid-1') };
const uid = { master: 'master-uid', ana: 'ana-uid-1' };
const settings = doc(root, 'platform_settings/global');
await setDoc(doc(root, 'users/master-uid'), { role: 'platform_admin' });
await setDoc(doc(root, 'users/ana-uid-1'), { role: 'user' });

let n = 0;
const club = (who) => {
  const id = `${uid[who].slice(0, 8)}c${n += 1}`;
  const batch = writeBatch(db[who]);
  batch.set(doc(db[who], 'clubs', id), { id, name: 'x', created_by: uid[who], member_count: 1 });
  batch.set(doc(db[who], 'club_members', `${id}_${uid[who]}`), { club_id: id, user_id: uid[who], role: 'admin', joined_at: serverTimestamp() });
  return batch.commit();
};
const community = (who) => setDoc(doc(db[who], 'communities', `k${n += 1}`), { name: 'x', owner_id: uid[who], visibility: 'public', member_count: 0 });
const set = (flag, open) => setDoc(settings, { feature_flags: { admin_roles_v1: flag }, ...(open ? { roles: { open } } : {}) });

await deleteDoc(settings);
await ok('sem configuração, qualquer conta cria abrigo', () => club('ana'));
await ok('sem configuração, qualquer conta cria comunidade', () => community('ana'));
await set(true);
await ok('recurso ligado e nada fechado: cria abrigo', () => club('ana'));
await set(true, { clubs: false, communities: true });
await no('fechado para abrigos: conta comum não cria', () => club('ana'));
await ok('fechado para abrigos: comunidade continua aberta', () => community('ana'));
await ok('fechado para abrigos: a administração cria', () => club('master'));
await set(true, { clubs: true, communities: false });
await ok('fechado para comunidades: abrigo continua aberto', () => club('ana'));
await no('fechado para comunidades: conta comum não cria', () => community('ana'));
await set(false, { clubs: false, communities: false });
await ok('recurso desligado: tudo aberto de novo', async () => { await club('ana'); await community('ana'); });
finish();
