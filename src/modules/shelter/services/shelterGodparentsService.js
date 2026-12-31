/**
 * Padrinhos do abrigo (flag SHELTER_GODPARENTS_V1).
 *
 *   - clubs/{id}/godparent_settings/main  chave PIX e convite; leitura pública
 *   - clubs/{id}/godparents/{pessoa}      o combinado e os meses pagos
 *
 * Quem se inscreve pelo site tem o próprio uid como id do documento; quem a
 * equipe cadastra ganha id automático. `declared` é da pessoa ("já paguei") e
 * `confirmed` é da equipe; firestore.rules garante a separação.
 */
import {
  collection, deleteField, doc, getDoc, getDocs, runTransaction, setDoc, updateDoc,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { createNotification, notifyUsers } from '@/core/services/notificationService';
import { CLUB_PERMISSION } from '@/modules/organizations/domain/constants';
import { listClubStaffIds } from '@/modules/organizations/services/clubStaffService';
import { buildReversal, reversalId } from '../domain/finance/accountability';
import {
  amountOf, godparentSchema, monthLabel, reminderText, settingsSchema,
} from '../domain/finance/godparents';
import { todayISO } from '../domain/operational/routines';

const col = (clubId) => collection(db, 'clubs', clubId, 'godparents');
const ref = (clubId, id) => doc(db, 'clubs', clubId, 'godparents', id);
const settingsRef = (clubId) => doc(db, 'clubs', clubId, 'godparent_settings', 'main');
const ledgerCol = (clubId) => collection(db, 'clubs', clubId, 'shelter_ledger');
const audit = (action, actor, details) => createAuditLog({ action, actor, details }).catch(() => {});
const updated = (user) => ({ updated_by: user.uid, updated_at_ms: Date.now() });
const publicLink = (clubId) => `/organizacoes/${clubId}?tab=donations`;

function requireUser(user) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
}

function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error(result.error.issues[0].message);
  return result.data;
}

export async function getSettings(clubId) {
  const snap = await getDoc(settingsRef(clubId));
  return snap.exists() ? snap.data() : null;
}

export async function saveSettings(clubId, input, user) {
  requireUser(user);
  await setDoc(settingsRef(clubId), { ...parse(settingsSchema, input), club_id: clubId, ...updated(user) });
  await audit('shelter_godparent_settings_saved', user, { club_id: clubId, open: input.open });
}

export async function listGodparents(clubId) {
  return (await getDocs(col(clubId))).docs.map((d) => ({ ...d.data(), id: d.id }));
}

export async function getMyGodparent(clubId, uid) {
  const snap = await getDoc(ref(clubId, uid));
  return snap.exists() ? { ...snap.data(), id: snap.id } : null;
}

const fresh = (clubId, user) => ({
  club_id: clubId, status: 'active', started_on: todayISO(), declared: {}, created_at_ms: Date.now(), ...updated(user),
});

/** A própria pessoa: inscreve, muda o valor ou volta depois de encerrar. */
export async function pledge(clubId, mine, input, user) {
  requireUser(user);
  const value = parse(godparentSchema, input);
  if (mine) {
    await updateDoc(ref(clubId, user.uid), {
      ...value,
      ...(mine.status !== 'active' && { status: 'active', started_on: todayISO() }),
      ...updated(user),
    });
  } else await setDoc(ref(clubId, user.uid), { ...value, ...fresh(clubId, user), user_uid: user.uid, confirmed: {} });
  if (mine?.status !== 'active') {
    await notifyUsers(await listClubStaffIds(clubId, CLUB_PERMISSION.FINANCE), {
      title: 'Novo padrinho ou madrinha',
      message: `${value.name} vai ajudar todo mês${value.pet_name ? `, por ${value.pet_name}` : ''}.`,
      link: `/organizacoes/${clubId}/admin?tab=finance:godparents`,
      actor: user,
    });
  }
}

export async function saveGodparent(clubId, person, input, user) {
  requireUser(user);
  const value = parse(godparentSchema, input);
  if (person) await updateDoc(ref(clubId, person.id), { ...value, ...updated(user) });
  else await setDoc(doc(col(clubId)), { ...value, ...fresh(clubId, user), user_uid: null, confirmed: {} });
  await audit('shelter_godparent_saved', user, { club_id: clubId });
}

/** Encerrar serve à pessoa e à equipe; os meses já pagos ficam. */
export async function setGodparentActive(clubId, person, active, user) {
  requireUser(user);
  await updateDoc(ref(clubId, person.id), {
    status: active ? 'active' : 'ended',
    ...(active && { started_on: todayISO() }),
    ...updated(user),
  });
}

/** Guarda o valor junto: o combinado pode mudar antes de o abrigo conferir. */
export async function declarePayment(clubId, { month, paid, amount }, user) {
  requireUser(user);
  await updateDoc(ref(clubId, user.uid), {
    [`declared.${month}`]: paid ? { at_ms: Date.now(), amount_cents: amount } : deleteField(), ...updated(user),
  });
}

/**
 * Confirma o mês e lança a receita, juntos. O lançamento é público: sem nome nem uid.
 * `person` é o que está na tela; se o valor mudou desde então, recusa.
 */
export async function confirmPayment(clubId, person, month, user) {
  requireUser(user);
  const entry = doc(ledgerCol(clubId));
  await runTransaction(db, async (tx) => {
    const current = (await tx.get(ref(clubId, person.id))).data();
    if (!current) throw new Error('Cadastro não encontrado. Atualize a página.');
    if (current.confirmed?.[month]) throw new Error('Este mês já estava confirmado. Atualize a página.');
    const amount = amountOf(current, month);
    if (amount !== amountOf(person, month)) throw new Error('O valor deste mês mudou. Confira e toque de novo.');
    const now = Date.now();
    tx.update(ref(clubId, person.id), {
      [`confirmed.${month}`]: { amount_cents: amount, by: user.uid, at_ms: now, entry_id: entry.id },
      ...updated(user),
    });
    tx.set(entry, {
      id: entry.id,
      club_id: clubId,
      type: 'revenue',
      category: 'Doações em dinheiro',
      value: amount / 100,
      date: todayISO(),
      note: `Padrinhos: contribuição de ${monthLabel(month)}`,
      source: 'godparents',
      created_by: user.uid,
      created_at_ms: now,
    });
  });
  await audit('shelter_godparent_confirmed', user, { club_id: clubId, month });
  if (person.user_uid) {
    await createNotification({
      userId: person.user_uid, title: 'Contribuição recebida', message: `O abrigo confirmou ${monthLabel(month)}. Obrigado!`, link: publicLink(clubId), actor: user,
    });
  }
}

/** Desfaz a confirmação e estorna a receita. Se ela já foi estornada ou excluída no financeiro, só reabre o mês. */
export async function undoConfirm(clubId, person, month, user) {
  requireUser(user);
  await runTransaction(db, async (tx) => {
    const current = (await tx.get(ref(clubId, person.id))).data();
    const done = current?.confirmed?.[month];
    if (!done) throw new Error('Este mês não está confirmado. Atualize a página.');
    const entry = await tx.get(doc(ledgerCol(clubId), done.entry_id));
    const reversal = doc(ledgerCol(clubId), reversalId(done.entry_id));
    const reversed = (await tx.get(reversal)).exists();
    tx.update(ref(clubId, person.id), { [`confirmed.${month}`]: deleteField(), ...updated(user) });
    if (entry.exists() && !reversed) {
      tx.set(reversal, {
        ...buildReversal({ ...entry.data(), id: entry.id }, { date: todayISO(), reason: 'contribuição confirmada por engano' }),
        id: reversal.id,
        club_id: clubId,
        created_by: user.uid,
        created_at_ms: Date.now(),
      });
    }
  });
  await audit('shelter_godparent_unconfirmed', user, { club_id: clubId, month });
}

/** Aviso no sino do app. `late`: [{ person, month }] só de quem tem conta. */
export async function remind(clubId, clubName, late, user) {
  requireUser(user);
  await Promise.all(late.map(({ person, month }) => createNotification({
    userId: person.user_uid, title: `Contribuição para ${clubName}`, message: reminderText(person, month, clubName), link: publicLink(clubId), actor: user,
  })));
}
