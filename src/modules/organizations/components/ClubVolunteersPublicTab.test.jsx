import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ClubVolunteersPublicTab from './ClubVolunteersPublicTab.jsx';

describe('ClubVolunteersPublicTab', () => {
  it('leva à inscrição com o abrigo já escolhido', () => {
    render(
      <MemoryRouter>
        <ClubVolunteersPublicTab clubId="club-1" club={{ name: 'Abrigo Test' }} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /Quero ser voluntário/i }))
      .toHaveAttribute('href', '/voluntarios/seja?abrigo=club-1');
  });
});
