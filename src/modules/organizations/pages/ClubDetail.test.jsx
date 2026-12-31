/**
 * Página pública do abrigo: quem vê o botão "Painel" e o pedido para entrar
 * na equipe (que antes só mostrava o aviso de sucesso, sem gravar).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const m = vi.hoisted(() => ({
  user: null, membership: null, requests: [], flags: {}, club: null, request: vi.fn(),
}));

vi.mock('@/core/lib/FirebaseAuthContext', () => ({ useAuth: () => ({ user: m.user }) }));
vi.mock('@/core/lib/FeatureFlagsContext', () => ({ useFeatureFlag: (f) => Boolean(m.flags[f]) }));
vi.mock('@/components/Seo', () => ({ default: () => null }));
vi.mock('../services/clubService', () => ({ getClub: () => Promise.resolve(m.club) }));
vi.mock('../hooks/useClubs', () => ({
  useMyMembership: () => ({ data: m.membership, isLoading: false }),
  useMyJoinRequests: () => ({ data: m.requests }),
  useMyClubInvites: () => ({ data: [] }),
  useRequestToJoinClub: () => ({ mutateAsync: m.request, isPending: false }),
}));
vi.mock('@/modules/pets/hooks/usePets', () => ({ useMyPets: () => ({ data: [] }) }));
vi.mock('@/modules/shelter/hooks/useShelterStore', () => ({ useStoreSettings: () => ({ data: null }) }));
for (const path of [
  '@/modules/shelter/components/store/ShelterStorePublicTab',
  '@/modules/shelter/components/ShelterMuralPublicBlock',
  '@/modules/shelter/components/VolunteerCtaCard',
  '@/modules/shelter/components/FosterCtaCard',
  '@/modules/shelter/components/PublicGallerySection',
]) vi.doMock(path, () => ({ default: () => null }));
vi.mock('../components/ClubPetsPublicTab', () => ({ default: () => <p>animais do abrigo</p> }));
vi.mock('../components/ClubGeneralTab', () => ({ default: () => <p>sobre o abrigo</p> }));
vi.mock('../components/ClubFeedTab', () => ({ default: () => null }));
vi.mock('../components/ClubDonationsTab', () => ({ default: () => null }));
vi.mock('../components/ClubFinanceTab', () => ({ default: () => null }));
vi.mock('../components/ClubTeamPublicTab', () => ({ default: () => null }));
vi.mock('../components/ClubVolunteersPublicTab', () => ({ default: () => null }));

const { default: ClubDetail } = await import('./ClubDetail.jsx');

function LoginProbe() {
  return <p>login, volta para {useLocation().state?.from?.pathname}</p>;
}

function renderPage(path = '/organizacoes/club-1') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/organizacoes/:orgId" element={<ClubDetail />} />
          <Route path="/login" element={<LoginProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return screen.findByTestId('club-detail-page');
}

const panel = () => screen.queryByRole('link', { name: /Painel/i });
const joinButton = () => screen.queryByRole('button', { name: /Pedir para entrar na equipe/i });

describe('ClubDetail', () => {
  beforeEach(() => {
    m.user = null;
    m.membership = null;
    m.requests = [];
    m.flags = {};
    m.club = { id: 'club-1', name: 'Pet lover', created_by: 'owner', city: 'Porto Alegre', state: 'RS' };
    m.request.mockReset().mockResolvedValue({ alreadyMember: false });
  });

  it('visitante não vê o painel e, ao pedir para entrar, vai ao login com retorno', async () => {
    await renderPage();
    expect(panel()).toBeNull();
    fireEvent.click(joinButton());
    expect(await screen.findByText('login, volta para /organizacoes/club-1')).toBeInTheDocument();
    expect(m.request).not.toHaveBeenCalled();
  });

  it('quem não é da equipe envia o pedido de verdade', async () => {
    m.user = { uid: 'outra' };
    await renderPage();
    expect(panel()).toBeNull();
    fireEvent.click(joinButton());
    await waitFor(() => expect(m.request).toHaveBeenCalledWith(m.club));
  });

  it('pedido pendente mostra que já foi enviado', async () => {
    m.user = { uid: 'outra' };
    m.requests = [{ club_id: 'club-1', status: 'pending' }];
    await renderPage();
    expect(joinButton()).toBeNull();
    expect(screen.getByRole('button', { name: 'Pedido enviado' })).toBeDisabled();
  });

  it.each([
    ['quem criou', { uid: 'owner' }, null],
    ['membro da equipe', { uid: 'membro' }, { role: 'volunteer' }],
  ])('%s vê um único link para o painel', async (_, user, membership) => {
    m.user = user;
    m.membership = membership;
    await renderPage();
    expect(panel()).toHaveAttribute('href', '/organizacoes/club-1/admin');
    expect(joinButton()).toBeNull();
  });

  it('com o acesso por tipo ligado, a equipe vê a página como o público', async () => {
    m.user = { uid: 'owner' };
    m.flags = { v4_persona_enabled: true };
    await renderPage();
    expect(panel()).toBeNull();
  });

  it('aceita o formato antigo de aba na URL', async () => {
    await renderPage('/organizacoes/club-1?tab=content:pets');
    expect(screen.getByText('animais do abrigo')).toBeInTheDocument();
  });
});
