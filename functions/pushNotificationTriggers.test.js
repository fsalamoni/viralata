import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const core = require('./sendPushNotificationCore.cjs');

describe('push de adoção', () => {
  it('avisa admins e quem tem permissão de animais, e mais ninguém', () => {
    expect(core.adoptionStaffUids([
      { user_id: 'dona', role: 'owner' },
      { user_id: 'admin', role: 'admin' },
      { user_id: 'animais', role: 'member', permissions: { animals: true } },
      { user_id: 'legado', role: 'member', permissions: { edit_pets: true } },
      { user_id: 'financeiro', role: 'member', permissions: { finance: true } },
      { user_id: 'membro', role: 'member' },
      { role: 'admin' },
    ])).toEqual(['dona', 'admin', 'animais', 'legado']);
  });

  it('usa os campos do formulário e as rotas reais do app', () => {
    const push = core.newApplicationPush('c1', 'a1', {
      pet_name: 'Tapioca', applicant_form: { full_name: 'Rosa Lima' },
    });
    expect(push.body).toBe('Rosa Lima quer adotar Tapioca.');
    expect(push.link).toBe('/organizacoes/c1/admin?tab=operational:applications');
    expect(core.validateInput({ ...push, recipientUid: 'u' }).ok).toBe(true);
  });

  it('avisa a pessoa só quando o status muda por decisão do abrigo', () => {
    const go = (from, to) => core.applicationStatusPush('c1', 'a1', { status: from }, { status: to, pet_name: 'Tapioca' });
    for (const to of ['under_review', 'approved', 'rejected', 'adoption_completed', 'cancelled']) {
      expect(go('applied', to).link).toBe('/adocoes/c1/a1');
      expect(core.validateInput({ ...go('applied', to), recipientUid: 'u' }).ok).toBe(true);
    }
    expect(go('approved', 'approved')).toBeNull();
    expect(go('applied', 'withdrawn')).toBeNull();
  });

  it('manda endereço completo ao FCM e não repete o aviso no sino', async () => {
    const collection = vi.fn(() => ({
      doc: () => ({ get: async () => ({ exists: true, data: () => ({ fcm_tokens: [{ token: 't' }] }) }) }),
    }));
    const send = vi.fn(async () => 'ok');
    const result = await core.sendPushCore({
      db: { collection },
      messaging: { send },
      logger: { info() {}, warn() {} },
      data: { recipientUid: 'u', type: 'adoption_workflow_status', link: '/adocoes/c1/a1' },
      inApp: false,
    });
    expect(result.sent).toBe(1);
    expect(send.mock.calls[0][0].webpush.fcmOptions.link).toBe('https://viralata.web.app/adocoes/c1/a1');
    expect(collection).not.toHaveBeenCalledWith('notifications');
  });
});
