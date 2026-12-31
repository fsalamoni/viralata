/**
 * Rotina, manutenção e estoque do abrigo (flag SHELTER_OPERATIONS_V1).
 *
 * Coleções, todas sob clubs/{clubId}, novas e restritas a quem opera o abrigo:
 *   - routines/{id}                       modelo da rotina
 *   - routine_runs/{rotina_AAAA-MM-DD}    o que foi feito no dia, e por quem
 *   - maintenance_orders/{id}             ordens de manutenção
 *   - stock_items/{id}                    item, com o saldo por lote
 *   - stock_items/{id}/movements/{id}     entradas e saídas; não mudam depois
 *   - assets/{id}                         patrimônio, com os empréstimos dentro
 */
import {
  collection, deleteDoc, deleteField, doc, getDocs, limit, orderBy, query,
  runTransaction, setDoc, updateDoc, where,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import {
  HISTORY_DAYS, MAINTENANCE_STATUS_LABEL, addDays, buildRoutineItems, isMaintenanceOpen,
  maintenanceSchema, routineSchema, runId, todayISO,
} from '../domain/operational/routines';
import { editAsset, lendAsset, retireAsset, returnAsset } from '../domain/operational/assets';
import { applyMovement, movementSchema, stockItemSchema } from '../domain/operational/stock';
import { genId } from '../domain/operational/tasks';

const col = (clubId, ...path) => collection(db, 'clubs', clubId, ...path);
const newRef = (...args) => doc(col(...args));
const rows = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));
const nameOf = (user) => user?.displayName || 'Equipe do abrigo';

function requireUser(user) {
  if (!user?.uid) throw new Error('Entre na sua conta para continuar.');
}

/** Valida e devolve a primeira mensagem em português, em vez do erro do zod. */
function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error(result.error.issues[0]?.message || 'Dados inválidos.');
  return result.data;
}

const audit = (action, actor, details) => createAuditLog({ action, actor, details }).catch(() => {});
const created = (clubId, user) => ({ club_id: clubId, created_by: user.uid, created_at_ms: Date.now() });
const updated = (user) => ({ updated_by: user.uid, updated_at_ms: Date.now() });

/* ============================== Rotina ============================== */

export async function listRoutines(clubId) {
  return rows(await getDocs(col(clubId, 'routines')))
    .sort((a, b) => (a.created_at_ms || 0) - (b.created_at_ms || 0));
}

export async function listRuns(clubId) {
  return rows(await getDocs(query(col(clubId, 'routine_runs'), where('date', '>=', addDays(todayISO(), -HISTORY_DAYS)))));
}

export async function saveRoutine(clubId, routine, input, user) {
  requireUser(user);
  const { items, ...value } = parse(routineSchema, input);
  const body = { ...value, items: buildRoutineItems(items, routine?.items), ...updated(user) };
  if (routine) await updateDoc(doc(col(clubId, 'routines'), routine.id), body);
  else await setDoc(newRef(clubId, 'routines'), { ...body, ...created(clubId, user) });
  await audit('shelter_routine_saved', user, { club_id: clubId, title: value.title });
}

export async function deleteRoutine(clubId, routine, user) {
  requireUser(user);
  await deleteDoc(doc(col(clubId, 'routines'), routine.id));
  await audit('shelter_routine_deleted', user, { club_id: clubId, title: routine.title });
}

/** Grava só o item marcado (merge): duas pessoas ao mesmo tempo não se apagam. */
export async function markRoutineItem(clubId, routine, itemId, { date, done }, user) {
  requireUser(user);
  await setDoc(doc(col(clubId, 'routine_runs'), runId(routine.id, date)), {
    club_id: clubId,
    routine_id: routine.id,
    title: routine.title,
    date,
    total: routine.items.length,
    done: { [itemId]: done ? { by: user.uid, by_name: nameOf(user), at_ms: Date.now() } : deleteField() },
    ...updated(user),
  }, { merge: true });
}

/* ============================== Manutenção ============================== */

export async function listOpenMaintenance(clubId) {
  return rows(await getDocs(query(col(clubId, 'maintenance_orders'), where('closed_at_ms', '==', null))));
}

export async function listClosedMaintenance(clubId) {
  return rows(await getDocs(query(
    col(clubId, 'maintenance_orders'), where('closed_at_ms', '>', 0), orderBy('closed_at_ms', 'desc'), limit(50),
  )));
}

export async function saveMaintenance(clubId, order, input, user) {
  requireUser(user);
  const value = parse(maintenanceSchema, input);
  if (order) await updateDoc(doc(col(clubId, 'maintenance_orders'), order.id), { ...value, ...updated(user) });
  else {
    await setDoc(newRef(clubId, 'maintenance_orders'), {
      ...value, status: 'pending', closed_at_ms: null, created_by_name: nameOf(user), ...created(clubId, user), ...updated(user),
    });
  }
  await audit('shelter_maintenance_saved', user, { club_id: clubId, title: value.title });
}

export async function setMaintenanceStatus(clubId, order, status, user) {
  requireUser(user);
  if (!MAINTENANCE_STATUS_LABEL[status]) throw new Error('Situação inválida.');
  await updateDoc(doc(col(clubId, 'maintenance_orders'), order.id), {
    status, closed_at_ms: isMaintenanceOpen({ status }) ? null : Date.now(), ...updated(user),
  });
  await audit('shelter_maintenance_status', user, { club_id: clubId, title: order.title, status });
}

/* ============================== Estoque ============================== */

export async function listStock(clubId) {
  return rows(await getDocs(col(clubId, 'stock_items'))).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export async function listMovements(clubId, itemId) {
  return rows(await getDocs(query(col(clubId, 'stock_items', itemId, 'movements'), orderBy('created_at_ms', 'desc'), limit(30))));
}

export async function saveStockItem(clubId, item, input, user) {
  requireUser(user);
  const value = parse(stockItemSchema, input);
  if (item) await updateDoc(doc(col(clubId, 'stock_items'), item.id), { ...value, ...updated(user) });
  else await setDoc(newRef(clubId, 'stock_items'), { ...value, lots: {}, last_movement_id: null, ...created(clubId, user), ...updated(user) });
  await audit('shelter_stock_item_saved', user, { club_id: clubId, name: value.name });
}

/** Saldo e movimento na mesma transação: ou grava os dois, ou nenhum. */
export async function registerMovement(clubId, item, input, user) {
  requireUser(user);
  const movement = parse(movementSchema, input);
  const itemRef = doc(col(clubId, 'stock_items'), item.id);
  const movementRef = newRef(clubId, 'stock_items', item.id, 'movements');
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(itemRef);
    if (!snap.exists()) throw new Error('Item não encontrado. Atualize a página.');
    const lots = applyMovement(snap.data().lots, movement, todayISO());
    tx.update(itemRef, { lots, last_movement_id: movementRef.id, ...updated(user) });
    tx.set(movementRef, { ...movement, created_by_name: nameOf(user), ...created(clubId, user) });
  });
}

export async function deleteStockItem(clubId, item, user) {
  requireUser(user);
  await deleteDoc(doc(col(clubId, 'stock_items'), item.id));
  await audit('shelter_stock_item_deleted', user, { club_id: clubId, name: item.name });
}

/* ============================== Patrimônio ============================== */

export async function listAssets(clubId) {
  return rows(await getDocs(col(clubId, 'assets'))).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/** Confere contra o que está gravado agora: duas pessoas não emprestam a mesma caixa. */
async function changeAsset(clubId, asset, change, user) {
  requireUser(user);
  const ref = doc(col(clubId, 'assets'), asset.id);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Bem não encontrado. Atualize a página.');
    tx.update(ref, { ...change(snap.data()), ...updated(user) });
  });
}

export async function saveAsset(clubId, asset, input, user) {
  requireUser(user);
  if (asset) await changeAsset(clubId, asset, (current) => editAsset(current, input), user);
  else {
    await setDoc(newRef(clubId, 'assets'), {
      ...editAsset(null, input), status: 'active', loans: [], ...created(clubId, user), ...updated(user),
    });
  }
  await audit('shelter_asset_saved', user, { club_id: clubId, name: input.name });
}

export async function lend(clubId, asset, input, user) {
  await changeAsset(clubId, asset, (current) => lendAsset(current, input, { id: genId('loan'), today: todayISO(), by: user.uid }), user);
  await audit('shelter_asset_lent', user, { club_id: clubId, name: asset.name });
}

export async function giveBack(clubId, asset, loanId, input, user) {
  await changeAsset(clubId, asset, (current) => returnAsset(current, loanId, input, { today: todayISO(), by: user.uid }), user);
  await audit('shelter_asset_returned', user, { club_id: clubId, name: asset.name });
}

export async function setAssetRetired(clubId, asset, retired, user) {
  await changeAsset(clubId, asset, (current) => retireAsset(current, retired), user);
  await audit(retired ? 'shelter_asset_retired' : 'shelter_asset_restored', user, { club_id: clubId, name: asset.name });
}

export async function deleteAsset(clubId, asset, user) {
  requireUser(user);
  await deleteDoc(doc(col(clubId, 'assets'), asset.id));
  await audit('shelter_asset_deleted', user, { club_id: clubId, name: asset.name });
}
