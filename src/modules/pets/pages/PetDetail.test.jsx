import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const state = vi.hoisted(() => ({ pet: null, interests: [], applications: [], update: null }));
vi.mock('../hooks/usePets', () => ({
  usePet: () => ({ data: state.pet, isLoading: false }),
  useUpdatePet: () => ({ mutateAsync: state.update }),
  useDeletePet: () => ({ mutateAsync: vi.fn() }),
  useInterestsByPet: () => ({ data: state.interests }),
  useMyRatingForPet: () => ({ data: null, isLoading: false }),
  useCreateRating: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock('@/modules/shelter/hooks/useAdoptionApplications', () => ({ useApplications: (clubId) => ({ data: clubId ? state.applications : [] }) }));
vi.mock('@/core/lib/FirebaseAuthContext', () => ({ useAuth: () => ({ user: { uid: 'dona' } }) }));
vi.mock('@/core/lib/FeatureFlagsContext', () => ({ useFeatureFlag: () => true }));
vi.mock('@/core/lib/useArenaPageClasses', () => ({ useArenaPageClasses: (c) => c }));
vi.mock('@/components/Seo', () => ({ Seo: () => null }));
vi.mock('@/modules/shelter/components/ApplicationsList', () => ({ ApplicationsList: ({ petId }) => <p>Pedidos de {petId}</p> }));
vi.mock('../components/InterestPanel', () => ({ default: ({ canChoose }) => <p>Interessados, escolher: {String(canChoose)}</p> }));
vi.mock('../components/PetOverview', () => ({ default: () => <p>Resumo do pet</p> }));
vi.mock('../components/PetRecords', () => ({ default: ({ kind }) => <p>{kind}</p> }));
vi.mock('../components/PetTimelineView', () => ({ default: () => null }));
vi.mock('../components/PetShareCard', () => ({ default: () => null }));
vi.mock('../components/PetTransferDialog', () => ({ PetTransferButton: () => null }));

import PetDetail from './PetDetail';

const setup = (url = '/pets/p1') => render(
  <MemoryRouter initialEntries={[url]}><Routes><Route path="/pets/:petId" element={<PetDetail />} /></Routes></MemoryRouter>,
);

describe('PetDetail (gestão do pet)', () => {
  beforeEach(() => {
    Object.assign(state, {
      pet: { id: 'p1', name: 'Bidu', status: 'available', owner_id: 'dona', owner_type: 'user', pet_seq: 7 },
      interests: [], applications: [], update: vi.fn(async () => {}),
    });
  });

  it('muda a situação em um toque e não regrava a atual', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Disponível' }));
    expect(state.update).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Adotado' }));
    await waitFor(() => expect(state.update).toHaveBeenCalledWith({ petId: 'p1', updates: { status: 'adopted' } }));
  });

  it('abre a aba do endereço, inclusive os nomes antigos', () => {
    setup('/pets/p1?tab=health');
    expect(screen.getByText('vet_visits')).toBeInTheDocument();
  });

  it('atalho antigo com # cai na aba nova', () => {
    setup('/pets/p1#timeline');
    expect(screen.getByRole('tab', { name: 'Histórico' })).toHaveAttribute('aria-selected', 'true');
  });

  it('tutor escolhe entre os interessados; abrigo decide pelos pedidos', () => {
    state.interests = [{ id: 'i1', user_id: 'andre', status: 'pending' }, { id: 'i2', user_id: 'bia', status: 'rejected' }];
    const { unmount } = setup('/pets/p1?tab=interests');
    expect(screen.getByRole('tab', { name: /Interessados.*1.*esperando resposta/ })).toBeInTheDocument();
    expect(screen.getByText('Interessados, escolher: true')).toBeInTheDocument();
    unmount();

    state.pet = { ...state.pet, owner_type: 'organization', owner_id: 'abrigo' };
    state.applications = [{ id: 'a1', status: 'under_review' }, { id: 'a2', status: 'rejected' }];
    setup('/pets/p1?tab=interests');
    expect(screen.getByRole('tab', { name: /2.*esperando resposta/ })).toBeInTheDocument();
    expect(screen.getByText('Pedidos de p1')).toBeInTheDocument();
    expect(screen.getByText('Interessados, escolher: false')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Pets do abrigo/ })).toHaveAttribute('href', '/organizacoes/abrigo/admin?tab=operational:animals');
  });
});
