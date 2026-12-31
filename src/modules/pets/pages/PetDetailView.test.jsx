/** Página pública do pet: o que a família vê, e o que não pode aparecer ali. */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let pet;
let user;
const rate = vi.fn(() => Promise.resolve());
vi.mock('@/core/lib/FirebaseAuthContext', () => ({ useAuth: () => ({ user }) }));
vi.mock('@/core/hooks/usePublicProfile', () => ({ usePublicProfile: (uid) => ({ data: uid ? { platform_name: 'Rita' } : undefined }) }));
vi.mock('@/core/lib/useArenaPageClasses', () => ({ useArenaPageClasses: (c) => c }));
vi.mock('@/modules/organizations/hooks/useClubs', () => ({ useClub: (id) => ({ data: id ? { id, name: 'Abrigo Sol', city: 'Porto Alegre' } : undefined }) }));
vi.mock('../hooks/usePets', () => ({
  usePet: () => ({ data: pet, isLoading: false }),
  useMyRatingForPet: () => ({ data: null, isLoading: false }),
  useCreateRating: () => ({ mutateAsync: rate, isPending: false }),
  useRatingSummary: () => ({ data: null }),
}));
vi.mock('@/modules/reports/components/ReportButton', () => ({ ReportButton: () => <button type="button">Denunciar</button> }));
vi.mock('@/modules/partners/components/PartnerBanner', () => ({ default: () => null }));
vi.mock('../components/PetFavoriteButton', () => ({ PetFavoriteButton: () => <button type="button">Favoritar</button> }));
vi.mock('../components/PetSimilar', () => ({ PetSimilar: () => null }));
vi.mock('../components/PublicHealthRecord', () => ({ default: () => null }));

import PetDetailView from './PetDetailView';

const open = () => render(
  <MemoryRouter initialEntries={['/pet/p1']}>
    <Routes>
      <Route path="/pet/:petId" element={<PetDetailView />} />
      <Route path="*" element={<p>outra tela</p>} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  user = null;
  pet = {
    id: 'p1', name: 'Mel', title: 'Título interno', breed: 'Poodle', species: 'dog', size: 'medium', age_group: 'adult', gender: 'female',
    status: 'available', owner_type: 'organization', owner_id: 'abrigo', photos: [], city: 'Porto Alegre', state: 'RS',
    vaccinated: 'yes', good_with_cats: false, rescue_address: 'Rua do resgate, 10', observations: 'nota interna',
  };
});

describe('página pública do pet', () => {
  it('sem conta: mostra o pet, quem cuida, favoritar e o pedido, sem nada interno do abrigo', () => {
    const { container } = open();
    expect(screen.getByRole('heading', { level: 1, name: 'Mel' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Abrigo Sol/ })).toHaveAttribute('href', '/organizacoes/abrigo');
    expect(screen.getByText('Favoritar')).toBeInTheDocument();
    expect(screen.getByText('Não convive bem com gatos')).toBeInTheDocument();
    expect(screen.queryByText(/Convive bem com crianças/)).toBeNull();
    expect(container.textContent).not.toMatch(/Título interno|Poodle|Rua do resgate|nota interna|Administrar|Editar/);
    fireEvent.click(screen.getAllByRole('button', { name: 'Quero adotar' })[0]);
    expect(screen.getByText('outra tela')).toBeInTheDocument();
  });

  it.each(['adopted', 'unavailable'])('status %s: não oferece a adoção', (status) => {
    pet.status = status;
    open();
    expect(screen.queryByRole('button', { name: 'Quero adotar' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ver pets para adoção' })).toBeInTheDocument();
  });

  it('quem adotou pode avaliar', () => {
    user = { uid: 'ana' };
    Object.assign(pet, { status: 'adopted', adopted_by: 'ana' });
    open();
    expect(screen.getByText('Avalie quem cuidava do pet')).toBeInTheDocument();
  });

  it('valor desconhecido não quebra a página', () => {
    Object.assign(pet, { gender: 'x', size: 'x', species: 'x', owner_type: 'user', owner_id: 'rita' });
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Mel' })).toBeInTheDocument();
  });
});
