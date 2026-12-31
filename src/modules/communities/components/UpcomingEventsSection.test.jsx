import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const hook = vi.fn();
vi.mock('../hooks/useCommunities', () => ({ useMyUpcomingCommunityEvents: (...a) => hook(...a) }));

import UpcomingEventsSection from './UpcomingEventsSection.jsx';

const show = () => render(<MemoryRouter><UpcomingEventsSection userUid="u1" /></MemoryRouter>);

describe('UpcomingEventsSection', () => {
  it('sem eventos, leva à agenda', () => {
    hook.mockReturnValue({ data: [] });
    show();
    expect(screen.getByRole('link', { name: 'Ver a agenda' }).getAttribute('href')).toBe('/eventos');
  });

  it('mostra o evento e leva à página dele', () => {
    hook.mockReturnValue({ data: [{ id: 'e1', community_id: 'c1', title: 'Passeio', starts_at: new Date(Date.now() + 1e7).toISOString() }] });
    show();
    expect(screen.getByText('Passeio')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Passeio/ }).getAttribute('href')).toBe('/comunidade/c1/eventos/e1');
  });
});
