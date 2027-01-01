/**
 * Aparência e textos, contra o firestore.rules de verdade. Os payloads espelham
 * `appearanceService.js`.
 *
 *   npx firebase emulators:exec --only firestore --project demo-viralata \
 *     "node tests/security/appearance.emulator.mjs"
 */
import { readFileSync } from 'node:fs';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { as, finish, no, ok } from './emulator.mjs';

const ownerEmail = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8').match(/email\.lower\(\) == '([^']+)'/)[1];
const root = as('root');
const master = as('master', { email: ownerEmail });
const ana = as('ana');
for (const [u, role] of [['master', 'platform_admin'], ['ana', 'user']]) await setDoc(doc(root, `users/${u}`), { role });

const version = (by) => ({ appearance: { colors: { light: {}, dark: {} } }, by, by_name: 'x', created_at: serverTimestamp() });
const at = (db, id) => doc(db, 'appearance_versions', id);
const publish = (db, by, id) => {
  const batch = writeBatch(db);
  batch.set(doc(db, 'platform_settings/global'), { appearance: version(by).appearance }, { mergeFields: ['appearance'] });
  batch.set(at(db, id), { ...version(by), changes: '1 cor', created_at_ms: 1 });
  batch.delete(at(db, 'draft'));
  return batch.commit();
};

await ok('o dono guarda e troca o rascunho', async () => { await setDoc(at(master, 'draft'), version('master')); await setDoc(at(master, 'draft'), version('master')); });
await ok('o dono publica em um lote só', () => publish(master, 'master', 'v1'));
await ok('o dono lê o histórico', () => getDocs(collection(master, 'appearance_versions')));
await no('nem o dono muda uma versão publicada', () => setDoc(at(master, 'v1'), version('master')));
await no('nem o dono apaga uma versão publicada', () => deleteDoc(at(master, 'v1')));
await no('ninguém assina por outra pessoa', () => setDoc(at(master, 'v2'), version('ana')));
for (const [who, db] of [['ana', ana]]) {
  await no(`${who} não lê o rascunho`, () => getDoc(at(db, 'draft')));
  await no(`${who} não guarda rascunho`, () => setDoc(at(db, 'draft'), version(who)));
  await no(`${who} não publica`, () => publish(db, who, `de-${who}`));
}
await ok('qualquer pessoa lê a aparência no ar', () => getDoc(doc(ana, 'platform_settings/global')));
finish();
