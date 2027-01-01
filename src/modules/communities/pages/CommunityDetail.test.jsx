import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

let access;
let manageArea;
let query;
vi.mock('@/core/lib/FirebaseAuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/core/lib/FeatureFlagsContext', () => ({ useFeatureFlag: () => true }));
vi.mock('@/core/hooks/usePlaces', () => ({ useManageArea: () => manageArea }));
vi.mock('@/core/hooks/useStaffPersonaView', () => ({ useIsStaffPersonaActive: () => false }));
vi.mock('@/components/ui/confirm-provider', () => ({ useConfirm: () => vi.fn() }));
vi.mock('@/modules/partners/components/PartnerBanner', () => ({ default: () => null }));
vi.mock('../hooks/useCommunities', () => ({
  useCommunity: () => query,
  useCommunityAccess: () => access,
  useJoinCommunity: () => ({ mutateAsync: vi.fn() }),
  useRemoveCommunityMember: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock('../components/MuralTab', () => ({ default: () => <p>mural</p> }));
vi.mock('../components/ForumTab', () => ({ default: () => <p>conversas</p> }));
vi.mock('../components/EventsTab', () => ({ default: () => <p>eventos</p> }));
vi.mock('../components/PeopleTab', () => ({ default: () => <p>pessoas</p> }));
vi.mock('../components/SettingsTab', () => ({ default: () => <p>configurações</p> }));
const { default: CommunityDetail } = await import('./CommunityDetail');

const show = (search = '') => render(
  <MemoryRouter initialEntries={[`/comunidade/c1${search}`]}>
    <Routes><Route path="/comunidade/:communityId" element={<CommunityDetail />} /><Route path="/comunidade/:communityId/gestao" element={<p>gestão</p>} /></Routes>
  </MemoryRouter>,
);
const button = (name) => screen.queryByRole('button', { name });

describe('CommunityDetail', () => {
  beforeEach(() => {
    access = {};
    manageArea = false;
    query = { data: { id: 'c1', name: 'Amigos de Santos', description: '</script><b>oi</b>', member_count: 3 } };
  });

  it('visitante vê o mural, pode participar e não vê as configurações', () => {
    show('?tab=config');
    expect(screen.getByText('mural')).toBeTruthy();
    expect(screen.getByText('3 participantes')).toBeTruthy();
    expect(button('Participar')).toBeTruthy();
    expect(button('Sair')).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Configurações' })).toBeNull();
  });

  it('quem participa sai; quem criou não', () => {
    access = { isMember: true };
    const { unmount } = show();
    expect(button('Sair')).toBeTruthy();
    expect(button('Participar')).toBeNull();
    unmount();
    access = { isMember: true, isAdmin: true, isOwner: true };
    show();
    expect(button('Sair')).toBeNull();
  });

  it.each([
    ['equipe', 'pessoas'], ['content:forum', 'conversas'], ['settings', 'configurações'], ['qualquer', 'mural'],
  ])('o link antigo ?tab=%s abre %s', (tab, text) => {
    access = { isMember: true, isAdmin: true };
    show(`?tab=${tab}`);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it('com gestão própria, quem administra é levado a ela e a página fica sem configurações', () => {
    manageArea = true;
    access = { isMember: true, isAdmin: true };
    const { unmount } = show();
    expect(screen.queryByRole('tab', { name: 'Configurações' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Abrir gestão' }).getAttribute('href')).toBe('/comunidade/c1/gestao');
    unmount();
    show('?tab=config');
    expect(screen.getByText('gestão')).toBeTruthy();
  });

  it('o texto da comunidade não fecha a tag dos dados para buscadores', () => {
    const { container } = show();
    const script = container.querySelector('script');
    expect(script.innerHTML).not.toContain('</script>');
    expect(JSON.parse(script.innerHTML).description).toBe('</script><b>oi</b>');
  });

  it('falha de leitura não vira "não encontrada"', () => {
    query = { isError: true, refetch: vi.fn() };
    show();
    expect(screen.getByText('Não deu para abrir a comunidade')).toBeTruthy();
  });
});
