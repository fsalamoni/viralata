import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CONSENT_VERSION } from '@/modules/shelter/domain/legal/texts/cookies';

const m = vi.hoisted(() => ({ flag: true, user: null, audit: vi.fn(async () => {}) }));
vi.mock('@/core/lib/FeatureFlagsContext', () => ({ useFeatureFlag: () => m.flag }));
vi.mock('@/core/lib/FirebaseAuthContext', () => ({ useAuth: () => ({ user: m.user }) }));
vi.mock('@/core/services/auditService', () => ({ createAuditLog: m.audit }));

const { CookieBanner } = await import('./CookieBanner');
const show = () => render(<MemoryRouter><CookieBanner /></MemoryRouter>);
const banner = () => screen.queryByRole('region', { name: 'Aviso de cookies' });
const saved = () => JSON.parse(localStorage.getItem('cookie_consent'));

beforeEach(() => { localStorage.clear(); m.flag = true; m.user = null; m.audit.mockClear(); });
afterEach(cleanup);

describe('CookieBanner', () => {
  it.each([['Aceitar', 'accepted'], ['Só os essenciais', 'rejected']])('%s: grava a escolha e some', (label, consent) => {
    show();
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(banner()).toBeNull();
    expect(saved()).toMatchObject({ consent, version: CONSENT_VERSION });
    expect(m.audit).not.toHaveBeenCalled();
  });

  it('quem tem conta fica com a prova do consentimento', () => {
    m.user = { uid: 'u1', email: 'u1@exemplo.com' };
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Aceitar' }));
    expect(m.audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'cookie_consent_recorded' }));
  });

  it('só volta quando a versão muda ou o que está gravado não se lê', () => {
    localStorage.setItem('cookie_consent', JSON.stringify({ version: CONSENT_VERSION }));
    show();
    expect(banner()).toBeNull();
    for (const old of [JSON.stringify({ version: '1900-01-01' }), '{ quebrado', 'null']) {
      cleanup();
      localStorage.setItem('cookie_consent', old);
      show();
      expect(banner()).not.toBeNull();
    }
  });

  it('não aparece com a chave desligada', () => {
    m.flag = false;
    show();
    expect(banner()).toBeNull();
  });
});
