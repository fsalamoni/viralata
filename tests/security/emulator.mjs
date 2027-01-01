/** O que os testes de regras têm em comum: entrar como alguém e conferir se passa ou nega. */
import { initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, initializeFirestore, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080').split(':');
export const as = (uid, claims = {}) => {
  const db = initializeFirestore(initializeApp({ projectId: 'demo-viralata', apiKey: 'x' }, uid), {}, 'viralata');
  connectFirestoreEmulator(db, host, Number(port), { mockUserToken: uid === 'root' ? 'owner' : { sub: uid, user_id: uid, ...claims } });
  return db;
};
let bad = 0;
export const ok = async (name, fn) => {
  try { await fn(); console.log('ok   ', name); } catch (e) { bad += 1; console.log('FALHA', name, e.code || e.message); }
};
export const no = async (name, fn) => {
  try { await fn(); } catch (e) {
    if (e.code === 'permission-denied') { console.log('nega ', name); return; }
    bad += 1; console.log('FALHA', name, e.code || e.message); return;
  }
  bad += 1; console.log('FALHA (deixou)', name);
};
export const finish = () => {
  console.log(bad ? `${bad} FALHAS` : 'TUDO CERTO');
  process.exit(bad ? 1 : 0);
};
