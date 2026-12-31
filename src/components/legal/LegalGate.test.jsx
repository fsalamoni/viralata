/**
 * @fileoverview Tests do LegalGate (TASK-401 parte 2).
 */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('@/core/lib/FirebaseAuthContext', () => ({
  useAuth: vi.fn(),
}));
vi.mock('@/modules/shelter/services/termsAcceptanceService', () => ({
  getPendingTypes: vi.fn(() => Promise.resolve([])),
  acceptTerms: vi.fn(() => Promise.resolve({ lgpd_consent: true })),
}));

import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { acceptTerms, getPendingTypes } from '@/modules/shelter/services/termsAcceptanceService';
import LegalGate from './LegalGate';

const updateUserProfile = vi.fn(() => Promise.resolve());
const signedIn = (over = {}) => useAuth.mockReturnValue({
  user: { uid: 'u1', displayName: 'Maria Silva' }, userProfile: { full_name: 'Maria Silva' },
  isAuthenticated: true, isLoadingAuth: false, isProfileComplete: true, updateUserProfile, signOut: vi.fn(), ...over,
});

let container;
let root;
beforeEach(() => {
  vi.clearAllMocks();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

function renderAt(initialPath = '/feed') {
  act(() => {
    root.render(
      <MemoryRouter key={initialPath} initialEntries={[initialPath]}>
        <Routes>
          <Route path="/feed" element={<LegalGate><div data-testid="child">child</div></LegalGate>} />
          <Route path="/onboarding" element={<LegalGate><div data-testid="child">onboarding</div></LegalGate>} />
        </Routes>
      </MemoryRouter>
    );
  });
}

const child = () => container.querySelector('[data-testid="child"]');
const dialog = () => document.querySelector('[role="dialog"]');

describe('LegalGate', () => {
  it('não checa quem não entrou, quem não tem cadastro e as páginas liberadas', async () => {
    useAuth.mockReturnValue({ user: null, isAuthenticated: false, isLoadingAuth: false, isProfileComplete: false });
    await act(async () => { renderAt('/feed'); });
    signedIn({ isProfileComplete: false });
    await act(async () => { renderAt('/feed'); });
    signedIn();
    await act(async () => { renderAt('/onboarding'); });
    expect(child()).toBeTruthy();
    expect(getPendingTypes).not.toHaveBeenCalled();
  });

  it('com os aceites em dia, só completa o consentimento que faltou no perfil', async () => {
    signedIn({ userProfile: { lgpd_consent: true } });
    await act(async () => { renderAt('/feed'); });
    expect(dialog()).toBeNull();
    expect(updateUserProfile).not.toHaveBeenCalled();
    act(() => root.unmount());
    root = createRoot(container);
    signedIn();
    await act(async () => { renderAt('/feed'); });
    expect(updateUserProfile).toHaveBeenCalledWith({ lgpd_consent: true });
  });

  it('aceite pendente bloqueia até a pessoa aceitar', async () => {
    getPendingTypes.mockResolvedValueOnce(['privacy']);
    signedIn();
    await act(async () => { renderAt('/feed'); });
    expect(dialog().textContent).toContain('Sair da conta');
    await act(async () => { await new Promise((r) => { setTimeout(r, 20); }); });
    dialog().querySelectorAll('input[type="checkbox"]').forEach((box) => { act(() => box.click()); });
    const accept = [...dialog().querySelectorAll('button')].find((b) => b.textContent === 'Aceitar e continuar');
    await act(async () => { accept.click(); });
    // Campos no formato que o banco espera (regressão #117)
    expect(acceptTerms.mock.calls[0][1].items[0]).toMatchObject({
      terms_type: 'privacy', signature_text: 'Maria Silva', document_hash: expect.any(String), terms_version: expect.any(String),
    });
    expect(updateUserProfile).toHaveBeenCalledWith({ lgpd_consent: true });
    expect(dialog()).toBeNull();
  });
});
