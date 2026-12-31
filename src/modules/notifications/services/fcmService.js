/**
 * Avisos push neste aparelho (Firebase Cloud Messaging).
 *
 * Os aparelhos ficam em `users/{uid}.fcm_tokens[]`, lidos pelas functions.
 * A pessoa liga e desliga por um botão (PushToggle): navegadores só mostram o
 * pedido de permissão depois de um toque. Sem `VITE_FIREBASE_VAPID_KEY` no
 * build, tudo aqui fica desligado (D-PUSH-FCM).
 */
import { doc, runTransaction } from 'firebase/firestore';
import { db, getMessagingInstance } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY;
const MARK = 'viralata_push'; // { uid, token } de quem ligou neste navegador
const MAX_DEVICES = 10;

export const isPushConfigured = () => Boolean(VAPID_KEY);

export const isPushSupported = () => typeof window !== 'undefined'
  && 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;

function readMark() {
  try {
    return JSON.parse(localStorage.getItem(MARK)) || {};
  } catch {
    return {};
  }
}

export function isPushOn(uid) {
  return Boolean(uid) && isPushSupported() && Notification.permission === 'granted' && readMark().uid === uid;
}

async function currentToken(serviceWorkerRegistration) {
  // Sem o registro explícito, o SDK procura /firebase-messaging-sw.js, que não existe.
  const messaging = serviceWorkerRegistration && await getMessagingInstance();
  if (!messaging) return null;
  const { getToken } = await import('firebase/messaging');
  const token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration });
  return { messaging, token };
}

function saveTokens(uid, change) {
  const ref = doc(db, 'users', uid);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Perfil não encontrado.');
    const tokens = snap.data().fcm_tokens || [];
    const next = change(tokens);
    if (next !== tokens) tx.update(ref, { fcm_tokens: next });
  });
}

/** Grava o token deste aparelho no lugar do anterior. */
async function registerDevice(uid, token) {
  const { token: old } = readMark();
  await saveTokens(uid, (tokens) => (
    tokens.some((t) => t.token === token) && (old === token || !tokens.some((t) => t.token === old))
      ? tokens
      : [
        ...tokens.filter((t) => t.token !== token && t.token !== old),
        { token, platform: 'web', created_at: new Date().toISOString() },
      ].slice(-MAX_DEVICES)
  ));
  localStorage.setItem(MARK, JSON.stringify({ uid, token }));
}

/** Chamar a partir de um toque. Devolve 'on', 'denied' ou 'unsupported'; lança em falha. */
export async function enablePush(uid) {
  if (!uid || !isPushConfigured() || !isPushSupported()) return 'unsupported';
  if (await Notification.requestPermission() !== 'granted') return 'denied';
  const current = await currentToken(await navigator.serviceWorker.getRegistration());
  if (!current?.token) return 'unsupported';
  await registerDevice(uid, current.token);
  return 'on';
}

/** Desliga neste aparelho. Também roda ao sair da conta, para o próximo a entrar não receber avisos alheios. */
export async function disablePush(uid) {
  const { uid: owner, token } = readMark();
  if (!uid || owner !== uid) return;
  await saveTokens(uid, (tokens) => tokens.filter((t) => t.token !== token));
  localStorage.removeItem(MARK);
  if (!isPushSupported()) return;
  // Invalida no FCM também. O SDK só conhece o service worker depois de getToken.
  const current = await currentToken(await navigator.serviceWorker.getRegistration());
  if (!current) return;
  const { deleteToken } = await import('firebase/messaging');
  await deleteToken(current.messaging);
}

/**
 * Confere o token ao abrir o app: o FCM o troca de tempos em tempos, e cada
 * versão nova do service worker cancela a inscrição anterior (registerPwa).
 */
export async function syncPush(uid) {
  if (!isPushConfigured() || !isPushOn(uid)) return;
  try {
    const current = await currentToken(await navigator.serviceWorker.ready);
    if (current?.token) await registerDevice(uid, current.token);
  } catch (err) {
    logger.warn('fcmService.syncPush', { err: String(err) });
  }
}
