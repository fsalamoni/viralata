import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

let user;
let event;
vi.mock('@/core/lib/FirebaseAuthContext', () => ({ useAuth: () => ({ user }) }));
vi.mock('@/core/lib/FeatureFlagsContext', () => ({ useFeatureFlag: () => true }));
vi.mock('../components/CommunityEventParticipantsPanel', () => ({ default: () => <p>respostas</p> }));
vi.mock('../components/CommunityEventForm', () => ({ CommunityEventForm: () => null }));
vi.mock('../hooks/useCommunities', () => ({
  useCommunity: () => ({ data: { id: 'c1', name: 'Cães de Olinda', owner_id: 'dona' } }),
  useCommunityAccess: () => ({ canEvents: user?.uid === 'dona' }),
  useCommunityEvent: () => event,
  useDeleteCommunityEvent: () => ({ mutateAsync: vi.fn() }),
}));
const { default: CommunityEventDetail } = await import('./CommunityEventDetail');

const show = () => render(
  <MemoryRouter initialEntries={['/comunidade/c1/eventos/e1']}>
    <Routes><Route path="/comunidade/:communityId/eventos/:eventId" element={<CommunityEventDetail />} /></Routes>
  </MemoryRouter>,
);
const button = (name) => screen.queryByRole('button', { name });

describe('CommunityEventDetail', () => {
  beforeEach(() => {
    user = null;
    event = { data: { id: 'e1', title: 'Passeio', starts_at: '2999-01-10T12:00:00.000Z', location: 'Parque', created_by: 'ana' } };
  });

  it('sem conta, mostra o evento e a comunidade, sem editar nem excluir', () => {
    show();
    expect(screen.getByRole('heading', { name: 'Passeio' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Cães de Olinda' })).toBeTruthy();
    expect(button('Editar')).toBeNull();
    expect(button('Excluir')).toBeNull();
  });

  it.each(['ana', 'dona'])('quem criou e quem cuida dos eventos editam e excluem (%s)', (uid) => {
    user = { uid };
    show();
    expect(button('Editar')).toBeTruthy();
    expect(button('Excluir')).toBeTruthy();
  });

  it('outra pessoa só vê', () => {
    user = { uid: 'bia' };
    show();
    expect(button('Editar')).toBeNull();
    expect(button('Excluir')).toBeNull();
  });

  it('falha de leitura não vira "não encontrado"', () => {
    event = { isError: true, refetch: vi.fn() };
    show();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.queryByText('Evento não encontrado')).toBeNull();
  });
});
