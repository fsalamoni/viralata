import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const hook = vi.fn();
vi.mock('../hooks/useCommunities', () => ({ useMyUpcomingCommunityEvents: (...a) => hook(...a) }));

import UpcomingEventsSection from './UpcomingEventsSection.jsx';

const show = () => render(<MemoryRouter><UpcomingEventsSection userUid="u1" /></MemoryRouter>);

describe('UpcomingEventsSection', () => {
  it('sem eventos, convida a explorar comunidades', () => {
    hook.mockReturnValue({ data: [] });
    show();
    expect(screen.getByText('comunidades').getAttribute('href')).toBe('/comunidade');
  });

  it('mostra o evento e leva à página dele', () => {
    hook.mockReturnValue({ data: [{ id: 'e1', community_id: 'c1', title: 'Passeio', at: Date.now() + 1e7 }] });
    show();
    expect(screen.getByText('Passeio')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Passeio/ }).getAttribute('href')).toBe('/comunidade/c1/eventos/e1');
  });
});
