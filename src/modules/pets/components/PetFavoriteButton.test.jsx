import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = { user: { uid: 'u1' } };
vi.mock('@/core/lib/FirebaseAuthContext', () => ({ useAuth: () => auth }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../services/petService', () => ({ getFavoriteIds: vi.fn(), setFavorite: vi.fn(), getPetById: vi.fn() }));

import { toast } from 'sonner';
import { getFavoriteIds, setFavorite } from '../services/petService';
import { PetFavoriteButton } from './PetFavoriteButton';

const Login = () => <p>login de {useLocation().state?.from}</p>;
const show = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={['/feed?especie=dog']}>
      <Routes>
        <Route path="/feed" element={<><PetFavoriteButton petId="p1" /><PetFavoriteButton petId="p1" /></>} />
        <Route path="/login" element={<Login />} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
const pressed = () => screen.getAllByRole('button').map((b) => b.getAttribute('aria-pressed'));

describe('PetFavoriteButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.user = { uid: 'u1' };
    getFavoriteIds.mockResolvedValue([]);
    setFavorite.mockResolvedValue();
  });

  it('favorita, atualiza todos os corações do mesmo pet e lê o banco uma vez só', async () => {
    show();
    await waitFor(() => expect(screen.getAllByRole('button')[0].disabled).toBe(false));
    fireEvent.click(screen.getAllByRole('button')[0]);
    await waitFor(() => expect(pressed()).toEqual(['true', 'true']));
    expect(setFavorite).toHaveBeenCalledWith('u1', 'p1', true);
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(getFavoriteIds).toHaveBeenCalledTimes(1);
  });

  it('desfaz na tela e avisa quando a gravação falha', async () => {
    getFavoriteIds.mockResolvedValue(['p1']);
    setFavorite.mockRejectedValue(new Error('negado'));
    show();
    await waitFor(() => expect(pressed()).toEqual(['true', 'true']));
    fireEvent.click(screen.getAllByRole('button')[0]);
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(pressed()).toEqual(['true', 'true']);
  });

  it('sem login, leva à entrada guardando a página de volta', () => {
    auth.user = null;
    show();
    fireEvent.click(screen.getAllByRole('button')[0]);
    expect(screen.getByText('login de /feed?especie=dog')).toBeInTheDocument();
  });
});
