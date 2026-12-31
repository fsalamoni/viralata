/**
 * O painel do abrigo: menu conforme a permissão, endereços antigos e erro com
 * "tentar de novo". As abas são trocadas por marcadores.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const state = vi.hoisted(() => ({ membership: null, clubError: null, refetch: null }));

vi.mock('@/core/config/firebase', () => ({ db: {}, auth: {}, storage: {} }));
vi.mock('@/core/lib/FirebaseAuthContext', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { uid: 'u1', displayName: 'Ana' } }),
}));
vi.mock('@/core/lib/FeatureFlagsContext', () => ({
  useFeatureFlag: () => true,
  useFeatureFlags: () => ({ flags: new Proxy({}, { get: () => true }) }),
}));
vi.mock('@/core/hooks/useStaffPersonaView', () => ({ useIsStaffPersonaActive: () => false }));
vi.mock('@/modules/pets/hooks/usePets', () => ({ useMyPets: () => ({ data: [{ id: 'p1' }, { id: 'p2' }], isLoading: false }) }));
vi.mock('../hooks/useClubs', () => ({
  useClub: () => ({
    data: state.clubError ? undefined : { id: 'c1', name: 'Abrigo Sol', city: 'Santos', state: 'SP', owner_id: 'outra' },
    isLoading: false,
    error: state.clubError,
    refetch: state.refetch,
  }),
  useMyMembership: () => ({ data: state.membership, isLoading: false, error: null, refetch: vi.fn() }),
}));
vi.mock('@/modules/shelter/components/ShelterHomeTab', () => ({
  default: ({ has }) => <p>início{has('applications') ? ' com pedidos' : ''}</p>,
}));
vi.mock('@/modules/shelter/components/ApplicationsList', () => ({ default: () => <p>lista de pedidos</p> }));
vi.mock('@/modules/shelter/components/PetOpsTab', () => ({ default: ({ variant }) => <p>tabela {variant}</p> }));

import OrganizationAdminPanel from './OrganizationAdminPanel';

function open(search = '') {
  return render(
    <MemoryRouter initialEntries={[`/organizacoes/c1/admin${search}`]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/organizacoes/:orgId/admin" element={<OrganizationAdminPanel />} />
        <Route path="/organizacoes/:orgId" element={<p>página pública</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const tabs = (name) => within(screen.getByRole('navigation', { name })).getAllByRole('link').map((a) => a.textContent);

beforeEach(() => {
  Object.assign(state, { membership: { role: 'admin', status: 'active' }, clubError: null, refetch: vi.fn() });
});

describe('OrganizationAdminPanel', () => {
  it('abre no início, com o nome do abrigo e as sete áreas', async () => {
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Abrigo Sol' })).toBeTruthy();
    expect(screen.getByText('Santos, SP · 2 pets')).toBeTruthy();
    expect(tabs('Áreas do painel')).toEqual(['Início', 'Animais', 'Equipe', 'Comunicação', 'Loja', 'Financeiro', 'Ajustes']);
    expect(await screen.findByText('início com pedidos')).toBeTruthy();
  });

  it('o endereço antigo de um aviso abre a aba certa, marcada no menu', async () => {
    open('?tab=operational:applications');
    expect(await screen.findByText('lista de pedidos')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Pedidos de adoção' }).getAttribute('aria-current')).toBe('page');
  });

  it('trocar de visão em Saúde troca a tabela', async () => {
    open('?tab=health');
    expect(await screen.findByText('tabela medications')).toBeTruthy();
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Saúde' })).getAllByRole('link')[1]);
    expect(await screen.findByText('tabela vet_visits')).toBeTruthy();
  });

  it('quem só cuida dos animais não vê dinheiro nem ajustes', async () => {
    state.membership = { role: 'member', status: 'active', permissions: { animals: true } };
    open('?tab=general');
    expect(tabs('Áreas do painel')).not.toContain('Financeiro');
    expect(tabs('Áreas do painel')).not.toContain('Ajustes');
    expect(await screen.findByText('início com pedidos')).toBeTruthy();
  });

  it('quem não é da equipe volta para a página pública', async () => {
    state.membership = null;
    open();
    expect(await screen.findByText('página pública')).toBeTruthy();
  });

  it('falha de leitura mostra o botão de tentar de novo', () => {
    state.clubError = new Error('offline');
    open();
    fireEvent.click(screen.getByRole('button', { name: /tentar/i }));
    expect(state.refetch).toHaveBeenCalled();
  });
});
