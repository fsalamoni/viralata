/**
 * Campanhas de doação e comprovantes (`club_donations`, `club_donation_receipts`)
 * contra o firestore.rules de verdade. Espelha `clubDonationService.js`.
 *
 *   npx firebase emulators:exec --only firestore --project demo-viralata \
 *     "node tests/security/donations.emulator.mjs"
 */
import {
  collection, deleteDoc, doc, getDocs, increment, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { as, finish, no, ok } from './emulator.mjs';

const root = as('root');
const people = ['dona', 'doacoes', 'contas', 'ana', 'bia'];
const [dona, doacoes, contas, ana, bia] = people.map(as);
for (const u of people) await setDoc(doc(root, `users/${u}`), { role: 'user' });
await setDoc(doc(root, 'clubs/s1'), { id: 's1', created_by: 'dona', member_count: 3 });
await setDoc(doc(root, 'club_members/s1_doacoes'), { club_id: 's1', user_id: 'doacoes', role: 'member', permissions: { donations: true } });
await setDoc(doc(root, 'club_members/s1_contas'), { club_id: 's1', user_id: 'contas', role: 'member', permissions: { donations: true, finance: true } });

const campaign = (db, id = 'c1') => doc(db, 'club_donations', id);
const receipt = (db, id) => doc(db, 'club_donation_receipts', id);
const sent = (uid, more = {}) => ({
  donation_id: 'c1', club_id: 's1', user_id: uid, user_name: uid, file_url: 'x', amount: 50, status: 'pending', created_at: serverTimestamp(), ...more,
});
const mine = (db, uid) => getDocs(query(collection(db, 'club_donation_receipts'), where('user_id', '==', uid)));

console.log('== campanha');
await ok('equipe de doações abre', () => setDoc(campaign(doacoes), { club_id: 's1', title: 'Ração', goal: 100, raised: 0, enable_receipt_upload: true }));
await no('quem é de fora abre', () => setDoc(campaign(ana, 'c2'), { club_id: 's1', title: 'Falsa', goal: 1 }));
await no('quem é de fora muda o arrecadado', () => updateDoc(campaign(ana), { raised: 999 }));

console.log('== comprovante');
await ok('enviar', () => setDoc(receipt(ana, 'r1'), sent('ana')));
await no('enviar em nome de outra pessoa', () => setDoc(receipt(ana, 'r2'), sent('bia')));
await no('enviar já confirmado', () => setDoc(receipt(ana, 'r2'), sent('ana', { status: 'confirmed' })));
await no('enviar para outro abrigo', () => setDoc(receipt(ana, 'r2'), sent('ana', { club_id: 's2' })));
await ok('ver os próprios', () => mine(ana, 'ana'));
await no('ver os de outra pessoa', () => mine(bia, 'ana'));
await no('confirmar o próprio', () => updateDoc(receipt(ana, 'r1'), { status: 'confirmed' }));

const confirm = (db, uid, entry) => {
  const batch = writeBatch(db);
  batch.update(campaign(db), { raised: increment(50), updated_at: serverTimestamp() });
  batch.update(receipt(db, 'r1'), { status: 'confirmed', confirmed_amount: 50, entry_id: entry, reviewed_by: uid, reviewed_at: serverTimestamp() });
  if (entry) {
    batch.set(doc(db, `clubs/s1/shelter_ledger/${entry}`), {
      id: entry, club_id: 's1', type: 'revenue', category: 'Doações em dinheiro', value: 50, date: '2026-12-31', note: 'Campanha: Ração', source: 'campaign', created_by: uid, created_at_ms: 1,
    });
  }
  return batch.commit();
};
await no('lançar nas contas sem cuidar delas', () => confirm(doacoes, 'doacoes', 'e1'));
await ok('confirmar sem lançar', () => confirm(doacoes, 'doacoes', null));
await ok('confirmar e lançar', () => confirm(contas, 'contas', 'e1'));
await no('a equipe troca o valor que a pessoa informou', () => updateDoc(receipt(dona, 'r1'), { amount: 1 }));
await ok('não reconhecer', () => updateDoc(receipt(dona, 'r1'), { status: 'rejected', reviewed_by: 'dona', reviewed_at: serverTimestamp() }));
await ok('cancelar o próprio envio', () => deleteDoc(receipt(ana, 'r1')));

console.log('== sem comprovantes');
await ok('desligar', () => updateDoc(campaign(dona), { enable_receipt_upload: false }));
await no('enviar', () => setDoc(receipt(ana, 'r3'), sent('ana')));
finish();
