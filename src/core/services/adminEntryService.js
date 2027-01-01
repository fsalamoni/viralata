/**
 * Entrada da administração em abrigo, comunidade ou perfil de outra pessoa
 * (flag `admin_entry_v1`): com justificativa, por 60 minutos, e registrada.
 *
 *   admin_access_logs/{id}                       o registro, que não muda nem se apaga
 *   admin_access_sessions/{uid}_{tipo}_{alvo}    o acesso aberto agora
 *
 * Os dois nascem no mesmo commit: as rules recusam um sem o outro, e são elas
 * que liberam a leitura enquanto o acesso vale.
 */
import {
  collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, where, writeBatch,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { parseTimestamp } from '@/core/utils/timestamp';

export const ENTRY_MINUTES = 60;
export const ENTRY_REASON_MIN = 20;
export const ENTRY_REASON_MAX = 500;

/** Mesmas chaves do firestore.rules. */
export const ENTRY_REASONS = Object.freeze({
  support: 'Pedido de ajuda',
  correction: 'Corrigir um dado',
  abuse: 'Apurar denúncia',
  holder_request: 'Pedido do titular dos dados',
  court_order: 'Ordem da Justiça',
  security: 'Segurança da plataforma',
  other: 'Outro motivo',
});

const LOGS = 'admin_access_logs';
const SESSIONS = 'admin_access_sessions';
const sessionRef = (uid, kind, id) => doc(db, SESSIONS, `${uid}_${kind}_${id}`);

/** Minutos que restam, arredondados para cima. Zero quando venceu. */
export function minutesLeft(entry, now = Date.now()) {
  const started = parseTimestamp(entry?.started_at)?.getTime();
  return started ? Math.max(0, Math.ceil((started + ENTRY_MINUTES * 60_000 - now) / 60_000)) : 0;
}

/** Por que a justificativa não serve, ou null. */
export function entryReasonError({ category, text }) {
  if (!ENTRY_REASONS[category]) return 'Escolha o motivo.';
  const size = String(text || '').trim().length;
  if (size < ENTRY_REASON_MIN) return `Explique em pelo menos ${ENTRY_REASON_MIN} letras.`;
  if (size > ENTRY_REASON_MAX) return `Use no máximo ${ENTRY_REASON_MAX} letras.`;
  return null;
}

export async function openEntry({ kind, id, name, category, text }, user) {
  const error = entryReasonError({ category, text });
  if (error) throw new Error(error);
  const target = { target_kind: kind, target_id: id, target_name: String(name || '').slice(0, 200), admin_uid: user.uid, started_at: serverTimestamp() };
  const log = doc(collection(db, LOGS));
  const batch = writeBatch(db);
  batch.set(log, { ...target, admin_name: user.displayName || '', reason_category: category, reason_text: text.trim(), ended_at: null });
  batch.set(sessionRef(user.uid, kind, id), { ...target, log_id: log.id });
  await batch.commit();
}

export async function closeEntry(entry) {
  const batch = writeBatch(db);
  batch.delete(doc(db, SESSIONS, entry.id));
  batch.update(doc(db, LOGS, entry.log_id), { ended_at: serverTimestamp() });
  await batch.commit();
}

/** Os acessos que valem agora, com `minutes` restantes. */
export async function listOpenEntries(uid) {
  const snap = await getDocs(query(collection(db, SESSIONS), where('admin_uid', '==', uid)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), minutes: minutesLeft(d.data()) })).filter((e) => e.minutes > 0);
}

/** Para os services que conferem a permissão antes de gravar. */
export async function hasOpenEntry(kind, id, uid) {
  const snap = await getDoc(sessionRef(uid, kind, id));
  return snap.exists() && minutesLeft(snap.data()) > 0;
}

export async function listEntryLogs(max = 200) {
  const snap = await getDocs(query(collection(db, LOGS), orderBy('started_at', 'desc'), limit(max)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
