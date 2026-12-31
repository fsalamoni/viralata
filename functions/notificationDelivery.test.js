import { describe, expect, it, vi } from 'vitest';
import { buildEmail, deliverNotification, EMAIL_OF_TYPE, safeLink } from './notificationDelivery.js';
import { memoryDb } from './__mocks__/memoryDb.cjs';

const env = { RESEND_API_KEY: 'chave-de-teste', EMAIL_FROM: 'Viralata <avisos@example.org>' };
const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const person = { 'users/ana': { email: 'ana@example.org', fcm_tokens: [{ token: 't1' }] } };
const flags = (f) => ({ 'platform_config/feature_flags': f });
const notice = { user_id: 'ana', type: 'adoption_match', title: 'Título livre', message: 'Texto livre', link: '/adocoes/c1/a1' };

async function deliver(docs, notification = notice, extra = {}) {
  const db = memoryDb(docs);
  const send = vi.fn(async () => 'ok');
  const fetchImpl = vi.fn(async () => ({ ok: true }));
  const input = { db, messaging: () => ({ send }), logger, id: 'n1', notification, env, fetchImpl, now: new Date('2026-03-10T11:20:00Z'), ...extra };
  const result = await deliverNotification(input);
  return { db, send, fetchImpl, result, again: () => deliverNotification(input) };
}

describe('entrega dos avisos fora do app', () => {
  it('nasce desligada: sem chave nada sai', async () => {
    for (const docs of [person, { ...person, ...flags({ shelter_fcm_v1: false, email_v1: 'true' }) }]) {
      const { send, fetchImpl } = await deliver(docs);
      expect(send).not.toHaveBeenCalled();
      expect(fetchImpl).not.toHaveBeenCalled();
    }
  });

  it('celular: manda título, texto e endereço completo, com marca para não repetir', async () => {
    const { send, fetchImpl } = await deliver({ ...person, ...flags({ shelter_fcm_v1: true }) });
    expect(send.mock.calls[0][0]).toMatchObject({
      token: 't1',
      notification: { title: 'Título livre', body: 'Texto livre' },
      webpush: { notification: { tag: 'n1' }, fcmOptions: { link: 'https://viralata.web.app/adocoes/c1/a1' } },
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('e-mail: texto fixo, sem o que veio no aviso, no máximo um por hora', async () => {
    const { db, fetchImpl, again } = await deliver({ ...person, ...flags({ email_v1: true }) });
    const body = fetchImpl.mock.calls[0][1].body;
    expect(JSON.parse(body)).toMatchObject({ to: ['ana@example.org'], subject: EMAIL_OF_TYPE.adoption_match[0] });
    expect(body).not.toMatch(/livre/);
    expect(JSON.stringify(db.list('email_delivery_log'))).not.toContain('ana@example.org');
    expect((await again()).email).toBe(false);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('sem a chave do provedor, ou para tipo sem e-mail, não envia', async () => {
    const docs = { ...person, ...flags({ email_v1: true }) };
    expect((await deliver(docs, notice, { env: {} })).fetchImpl).not.toHaveBeenCalled();
    expect((await deliver(docs, { ...notice, type: 'chat_message' })).fetchImpl).not.toHaveBeenCalled();
  });

  it('respeita as preferências da pessoa', async () => {
    const all = flags({ email_v1: true, shelter_fcm_v1: true });
    const muted = await deliver({ ...person, ...all, 'users/ana/prefs/notifications': { interest_accepted: false } });
    expect([muted.send.mock.calls.length, muted.fetchImpl.mock.calls.length]).toEqual([0, 0]);
    const noEmail = await deliver({ ...person, ...all, 'users/ana/prefs/notifications': { email_notifications: false } });
    expect([noEmail.send.mock.calls.length, noEmail.fetchImpl.mock.calls.length]).toEqual([1, 0]);
  });

  it('nunca leva a endereço de fora', () => {
    for (const bad of ['https://golpe.example', '//golpe.example', '/\\golpe.example', 'javascript:1', null]) expect(safeLink(bad)).toBe('/');
    expect(buildEmail('reminder', '//golpe.example').html).not.toContain('golpe');
    expect(buildEmail('reminder', '/a"><b>').html).not.toContain('<b>');
  });
});
