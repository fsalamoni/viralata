import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const ok = (data) => ({ data, isLoading: false, isError: false, refetch: vi.fn() });
let fairs;
let community;
let team;
vi.mock('@/modules/shelter/hooks/usePublicExhibitions', () => ({ useUpcomingPublicExhibitions: () => fairs }));
vi.mock('@/modules/communities/hooks/useCommunities', () => ({ useUpcomingCommunityEvents: () => community }));
vi.mock('@/modules/organizations/hooks/useClubs', () => ({
  useMyClubs: () => ({ data: [{ id: 'c1', name: 'Abrigo Um' }] }), useAvailableEvents: () => ({ data: team }),
}));
vi.mock('@/core/lib/FeatureFlagsContext', () => ({ useFeatureFlag: () => true }));

const EventsUnified = (await import('@/pages/EventsUnified')).default;
const show = (url = '/eventos') => render(<MemoryRouter initialEntries={[url]}><EventsUnified /></MemoryRouter>);
const titles = () => screen.queryAllByRole('link').map((a) => a.querySelector('h3').textContent);

describe('Agenda', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-10T12:00:00Z'), toFake: ['Date'] });
    fairs = ok([{ id: 'f1', title: 'Feira da praça', datetime_start: '2027-01-16T12:00:00.000Z', datetime_end: '2027-01-16T17:00:00.000Z', shelter_name: 'Abrigo Um', shelter_city: 'Recife' }]);
    community = ok([{ id: 'e1', community_id: 'com1', title: 'Passeio no parque', starts_at: '2027-01-10T20:00:00.000Z', community_name: 'Cães de Olinda', city: 'Olinda' }]);
    team = [
      { id: 't1', club_id: 'c1', title: 'Reunião', starts_at: '2027-03-01T12:00:00.000Z' },
      { id: 't0', club_id: 'c1', title: 'Reunião antiga', starts_at: '2026-12-01T12:00:00.000Z' },
    ];
  });
  afterEach(() => vi.useRealTimers());

  it('junta tudo em ordem de data, por período, e esconde o que passou', () => {
    show();
    expect(titles()).toEqual(['Passeio no parque', 'Feira da praça', 'Reunião']);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Hoje', 'Nos próximos 7 dias', 'Mais para a frente']);
    expect(screen.getByRole('link', { name: /Passeio no parque/ }).getAttribute('href')).toBe('/comunidade/com1/eventos/e1');
  });

  it('filtra por tipo (também pelo endereço) e por cidade', () => {
    show('/eventos?tipo=feiras');
    expect(titles()).toEqual(['Feira da praça']);
    fireEvent.click(screen.getByRole('button', { name: 'Todos' }));
    fireEvent.change(screen.getByLabelText('Cidade'), { target: { value: 'Olinda' } });
    expect(titles()).toEqual(['Passeio no parque']);
  });

  it('se uma parte falhar, avisa, deixa tentar de novo e mostra o resto', () => {
    community = { ...ok(undefined), isError: true };
    show();
    expect(titles()).toEqual(['Feira da praça', 'Reunião']);
    fireEvent.click(screen.getByRole('button', { name: /Tentar novamente/ }));
    expect(community.refetch).toHaveBeenCalled();
  });

  it('sem nada marcado, explica o que vai aparecer ali, sem filtros', () => {
    fairs = ok([]); community = ok([]); team = [];
    show();
    expect(screen.getByText('Nenhum evento marcado por enquanto')).toBeTruthy();
    expect(screen.queryByRole('group')).toBeNull();
  });
});
