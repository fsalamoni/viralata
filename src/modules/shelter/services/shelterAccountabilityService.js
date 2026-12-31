/**
 * Prestação de contas completa (flag SHELTER_ACCOUNTABILITY_V1).
 *
 * Coleções, todas sob clubs/{clubId} e aditivas:
 *   - shelter_ledger                    lançamentos (já existia; leitura pública)
 *   - shelter_ledger_receipts/{entryId} comprovante; só a equipe financeira lê
 *   - shelter_finance_budgets/{AAAA}    orçamento do ano
 *   - shelter_finance_reports/{AAAA}    relatório fechado; existir = ano fechado
 *
 * O ano fechado é garantido em firestore.rules, não aqui.
 */

import {
  collection, deleteDoc, doc, getDoc, getDocFromServer, getDocs, getDocsFromServer,
  query, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { createAuditLog } from '@/core/services/auditService';
import { uploadFile } from '@/core/services/storageService';
import {
  ACCOUNTABILITY_LIMITS, OPINION_LABELS, buildAnnualReport, buildReversal, reversalId,
} from '../domain/finance/accountability';
import { bankEntryId } from '../domain/finance/bankStatement';

const BATCH = 200;

const col = (clubId, name) => collection(db, 'clubs', clubId, name);
const ref = (clubId, name, id) => doc(db, 'clubs', clubId, name, String(id));
const rows = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));
const nameOf = (user) => user?.displayName || user?.email || 'Equipe do abrigo';

function requireUser(user) {
  if (!user?.uid) throw new Error('Usuário não autenticado.');
}

const audit = (action, actor, details) => createAuditLog({ action, actor, details }).catch(() => {});

/* ============================== Comprovantes ============================== */

export async function listReceipts(clubId) {
  return rows(await getDocs(col(clubId, 'shelter_ledger_receipts')));
}

export async function attachReceipt(clubId, entryId, file, user) {
  requireUser(user);
  const up = await uploadFile(file, { uid: user.uid, folder: clubId, root: 'shelter_receipts' });
  await setDoc(ref(clubId, 'shelter_ledger_receipts', entryId), {
    club_id: clubId,
    entry_id: entryId,
    url: up.url,
    path: up.path,
    name: up.name,
    content_type: up.content_type,
    uploaded_by: user.uid,
    uploaded_at_ms: Date.now(),
  });
  await audit('shelter_ledger_receipt_attached', user, { club_id: clubId, entry_id: entryId });
}

/* ============================== Estorno ============================== */

export async function reverseEntry(clubId, entry, { date, reason }, user) {
  requireUser(user);
  const id = reversalId(entry.id);
  const target = ref(clubId, 'shelter_ledger', id);
  if ((await getDoc(target)).exists()) throw new Error('Este lançamento já foi estornado.');
  await setDoc(target, {
    ...buildReversal(entry, { date, reason }),
    id,
    club_id: clubId,
    created_by: user.uid,
    created_at_ms: Date.now(),
  });
  await audit('shelter_ledger_entry_reversed', user, { club_id: clubId, entry_id: entry.id, value: entry.value });
}

/* ============================== Extrato ============================== */

/** Liga cada movimento ao id que ele terá e marca os já importados. */
export async function markImported(clubId, movements, entries) {
  const known = new Set(entries.map((e) => e.id));
  return Promise.all(movements.map(async (m) => {
    const id = await bankEntryId(clubId, m.ref);
    return { ...m, id, duplicate: known.has(id) };
  }));
}

export async function importMovements(clubId, movements, user) {
  requireUser(user);
  const now = Date.now();
  for (let i = 0; i < movements.length; i += BATCH) {
    const batch = writeBatch(db);
    movements.slice(i, i + BATCH).forEach((m) => {
      // Lista fechada de campos: o texto do banco (nome, CPF) não pode ir para
      // uma coleção de leitura pública.
      batch.set(ref(clubId, 'shelter_ledger', m.id), {
        id: m.id,
        club_id: clubId,
        type: m.type,
        category: m.category,
        value: m.value,
        date: m.date,
        note: String(m.note || '').trim().slice(0, 300),
        source: m.source || 'bank_statement',
        created_by: user.uid,
        created_at_ms: now,
      });
    });
    // Em série: se um lote falhar, os anteriores ficam e reimportar completa o resto.
    // eslint-disable-next-line no-await-in-loop
    await batch.commit();
  }
  await audit('shelter_ledger_imported', user, { club_id: clubId, count: movements.length });
}

/** Lançamentos da aba antiga (`club_ledger`), que só a equipe financeira lê. */
export async function listOldLedger(clubId) {
  return rows(await getDocs(query(collection(db, 'club_ledger'), where('club_id', '==', clubId))));
}

/* ============================== Orçamento ============================== */

export async function getBudget(clubId, year) {
  const snap = await getDoc(ref(clubId, 'shelter_finance_budgets', year));
  return snap.exists() ? snap.data() : null;
}

export async function saveBudget(clubId, year, budget, user) {
  requireUser(user);
  const clean = (map) => Object.fromEntries(
    Object.entries(map || {}).map(([k, v]) => [k, Number(v)]).filter(([, v]) => v > 0),
  );
  await setDoc(ref(clubId, 'shelter_finance_budgets', year), {
    club_id: clubId,
    year: String(year),
    revenue: clean(budget.revenue),
    expense: clean(budget.expense),
    updated_by: user.uid,
    updated_at_ms: Date.now(),
  });
  await audit('shelter_budget_saved', user, { club_id: clubId, year: String(year) });
}

/* ============================== Relatório anual ============================== */

export async function listReports(clubId) {
  return rows(await getDocs(col(clubId, 'shelter_finance_reports')));
}

export async function closeYear(clubId, year, { notes }, user) {
  requireUser(user);
  if (Number(year) >= new Date().getFullYear()) throw new Error('Só dá para fechar um ano que já terminou.');
  // Direto do servidor: um retrato definitivo não pode sair do cache.
  const [entries, receipts, budget] = await Promise.all([
    getDocsFromServer(col(clubId, 'shelter_ledger')),
    getDocsFromServer(col(clubId, 'shelter_ledger_receipts')),
    getDocFromServer(ref(clubId, 'shelter_finance_budgets', year)),
  ]);
  const report = buildAnnualReport({
    year,
    entries: rows(entries),
    budget: budget.data(),
    receiptIds: new Set(receipts.docs.map((d) => d.id)),
    notes,
  });
  if (!report.entries_count) throw new Error('Não há lançamentos neste ano.');
  await setDoc(ref(clubId, 'shelter_finance_reports', year), {
    ...report,
    club_id: clubId,
    closed_by: user.uid,
    closed_by_name: nameOf(user),
    closed_at_ms: Date.now(),
  });
  await audit('shelter_finance_year_closed', user, { club_id: clubId, year: String(year) });
}

export async function reopenYear(clubId, year, user) {
  requireUser(user);
  await deleteDoc(ref(clubId, 'shelter_finance_reports', year));
  await audit('shelter_finance_year_reopened', user, { club_id: clubId, year: String(year) });
}

export async function giveOpinion(clubId, year, { opinion, text }, user) {
  requireUser(user);
  if (!OPINION_LABELS[opinion]) throw new Error('Escolha o parecer.');
  await updateDoc(ref(clubId, 'shelter_finance_reports', year), {
    opinion,
    opinion_text: String(text || '').trim().slice(0, ACCOUNTABILITY_LIMITS.OPINION_MAX),
    opinion_by: user.uid,
    opinion_by_name: nameOf(user),
    opinion_at_ms: Date.now(),
  });
  await audit('shelter_finance_opinion_given', user, { club_id: clubId, year: String(year), opinion });
}
