import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ doc: {}, token: 'tok-1', deleted: 0 }));

vi.mock('@/core/config/firebase', () => ({ db: {}, getMessagingInstance: async () => ({}) }));
vi.mock('@/core/lib/logger', () => ({ logger: { warn: vi.fn() } }));
vi.mock('firebase/messaging', () => ({
  getToken: vi.fn(async (_m, options) => {
    if (!options.serviceWorkerRegistration) throw new Error('sem service worker');
    return state.token;
  }),
  deleteToken: vi.fn(async () => { state.deleted += 1; }),
}));
vi.mock('firebase/firestore', () => ({
  doc: vi.fn(),
  runTransaction: (_db, fn) => fn({
    get: async () => ({ exists: () => true, data: () => state.doc }),
    update: (_ref, patch) => Object.assign(state.doc, patch),
  }),
}));

let push;
beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('VITE_FIREBASE_VAPID_KEY', 'chave');
  Object.assign(state, { doc: {}, token: 'tok-1', deleted: 0 });
  localStorage.clear();
  vi.stubGlobal('Notification', { permission: 'granted', requestPermission: async () => 'granted' });
  vi.stubGlobal('PushManager', class {});
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true, value: { getRegistration: async () => ({}), ready: Promise.resolve({}) },
  });
  push = await import('./fcmService');
});

const tokens = () => (state.doc.fcm_tokens || []).map((t) => t.token);

describe('avisos push neste aparelho', () => {
  it('liga, não repete o aparelho e desliga', async () => {
    state.doc.fcm_tokens = [{ token: 'outro-aparelho' }];
    expect(await push.enablePush('u1')).toBe('on');
    await push.enablePush('u1');
    expect(tokens()).toEqual(['outro-aparelho', 'tok-1']);
    expect(push.isPushOn('u1')).toBe(true);
    expect(push.isPushOn('u2')).toBe(false);

    await push.disablePush('u1');
    expect(tokens()).toEqual(['outro-aparelho']);
    expect(state.deleted).toBe(1);
    expect(push.isPushOn('u1')).toBe(false);
  });

  it('troca o token antigo pelo novo, sem acumular', async () => {
    state.doc.fcm_tokens = [{ token: 'outro-aparelho' }];
    await push.enablePush('u1');
    state.token = 'tok-2';
    await push.syncPush('u1');
    expect(tokens()).toEqual(['outro-aparelho', 'tok-2']);
  });

  it('não grava nada sem permissão nem para quem não ligou', async () => {
    vi.stubGlobal('Notification', { permission: 'default', requestPermission: async () => 'denied' });
    expect(await push.enablePush('u1')).toBe('denied');
    await push.syncPush('u1');
    await push.disablePush('u1');
    expect(tokens()).toEqual([]);
  });

  it('fica desligado sem a chave', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_FIREBASE_VAPID_KEY', '');
    const off = await import('./fcmService');
    expect(off.isPushConfigured()).toBe(false);
    expect(await off.enablePush('u1')).toBe('unsupported');
  });
});
