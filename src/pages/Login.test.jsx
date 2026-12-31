import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const auth = vi.hoisted(() => ({ value: {} }));
vi.mock('@/core/lib/FirebaseAuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('@/components/Seo', () => ({ default: () => null }));

import Login from './Login';

const show = (over = {}) => {
  auth.value = {
    signInWithGoogle: vi.fn().mockResolvedValue(), isAuthenticated: false, isLoadingAuth: false,
    authError: null, isAuthAvailable: true, isProfileComplete: true, ...over,
  };
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/onboarding" element={<p>cadastro</p>} />
        <Route path="*" element={<p>dentro</p>} />
      </Routes>
    </MemoryRouter>,
  );
};

describe('Login', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('entra com um toque', () => {
    show();
    fireEvent.click(screen.getByTestId('google-login-btn'));
    expect(auth.value.signInWithGoogle).toHaveBeenCalledOnce();
  });

  it('mostra o motivo quando o login falha', () => {
    show({ authError: { message: 'Janela fechada' } });
    expect(screen.getByRole('alert').textContent).toContain('Janela fechada');
  });

  it('quem já entrou sai desta tela; perfil incompleto vai para o cadastro', () => {
    show({ isAuthenticated: true });
    expect(screen.getByText('dentro')).toBeTruthy();
    document.body.innerHTML = '';
    show({ isAuthenticated: true, isProfileComplete: false });
    expect(screen.getByText('cadastro')).toBeTruthy();
  });
});
