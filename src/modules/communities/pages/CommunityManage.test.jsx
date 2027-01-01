import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

let membership;
vi.mock('@/core/lib/FirebaseAuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1' } }) }));
vi.mock('@/core/hooks/usePlaces', () => ({ useManageArea: () => true }));
vi.mock('../hooks/useCommunities', () => ({
  useCommunity: () => ({ data: { id: 'c1', name: 'Amigos', owner_id: 'outra' } }),
  useMyCommunityMembership: () => membership,
}));
vi.mock('../components/PeopleTab', () => ({ default: () => <p>pessoas</p> }));
vi.mock('../components/EventsTab', () => ({ default: () => <p>eventos</p> }));
vi.mock('../components/InviteTab', () => ({ default: () => <p>convites</p> }));
vi.mock('../components/SettingsTab', () => ({ default: () => <p>dados</p> }));
const { default: CommunityManage } = await import('./CommunityManage');

const show = (search = '') => render(
  <MemoryRouter initialEntries={[`/comunidade/c1/gestao${search}`]}>
    <Routes><Route path="/comunidade/:communityId/gestao" element={<CommunityManage />} /></Routes>
  </MemoryRouter>,
);

describe('CommunityManage', () => {
  beforeEach(() => { membership = { data: { role: 'admin' } }; });

  it('quem administra vê o papel e abre a aba pedida', () => {
    show('?tab=dados');
    expect(screen.getByTestId('manage-bar').textContent).toContain('Você administra');
    expect(screen.getByText('dados')).toBeTruthy();
  });

  it.each([
    ['quem só participa, mesmo com tarefa', { data: { role: 'member', permissions: { events: true } } }],
    ['quem não participa', { data: null }],
  ])('%s não vê a gestão', (_, m) => {
    membership = m;
    show();
    expect(screen.getByText('Só quem administra abre a gestão')).toBeTruthy();
    expect(screen.queryByText('pessoas')).toBeNull();
  });

  it('enquanto o papel carrega, não diz que a pessoa não pode', () => {
    membership = { isLoading: true };
    show();
    expect(screen.queryByText('Só quem administra abre a gestão')).toBeNull();
  });
});
