/**
 * Contrato da tela "Quero adotar" com os hooks: o pedido V3 ficou meses sem
 * gravar porque a página chamava o hook com um formato que ele não aceitava.
 */
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const submit = vi.fn();
const interest = vi.fn();
let pet;
let myApplications;

vi.mock('@/core/lib/FirebaseAuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'u1', displayName: 'Maria Silva', email: 'maria@demo.test' },
    userProfile: { full_name: 'Maria Silva', phone: '51999990000', housing_type: 'house_with_yard' },
  }),
}));
vi.mock('@/modules/pets/hooks/usePets', () => ({
  usePet: () => ({ data: pet, isLoading: false }),
  useCreateInterest: () => ({ mutateAsync: interest, isPending: false }),
}));
vi.mock('@/modules/shelter/hooks/useAdoptionApplications', () => ({
  useMyApplications: () => ({ data: myApplications }),
  useSubmitApplication: () => ({ mutateAsync: submit, isPending: false }),
}));
vi.mock('@/modules/shelter/hooks/useShelterDocuments', () => ({
  usePublishedDocuments: () => [
    { id: 'd1', title: 'Regras para adotar', body: 'Tela nas janelas.', for_adopters: true },
    { id: 'd2', title: 'Visitas ao abrigo', body: 'Sábado de manhã.', for_adopters: false },
  ],
}));
vi.mock('@/components/Seo', () => ({ Seo: () => null }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const { default: AdoptionWizard } = await import('./AdoptionWizard');

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/quero-adotar/p1']}>
      <Routes><Route path="/quero-adotar/:petId" element={<AdoptionWizard />} /></Routes>
    </MemoryRouter>,
  );
}
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  window.scrollTo = vi.fn();
  submit.mockReset().mockResolvedValue({ id: 'app-1' });
  interest.mockReset().mockResolvedValue({ id: 'i-1' });
  myApplications = [];
  pet = { id: 'p1', name: 'Rex', species: 'dog', status: 'available', owner_type: 'organization', owner_id: 'c1' };
});
afterEach(cleanup);

describe('Quero adotar', () => {
  it('mostra só o que o abrigo pediu para ler antes do pedido', () => {
    renderPage();
    expect(screen.getByText('Tela nas janelas.')).toBeTruthy();
    expect(screen.queryByText('Visitas ao abrigo')).toBeNull();
  });

  it('pet de abrigo: dados, termo e envio no formato que o hook espera', async () => {
    renderPage();
    type(/Por que você quer adotar Rex/, 'Temos espaço e tempo para cuidar.');
    click('Continuar');

    const terms = screen.getByRole('document');
    fireEvent.scroll(terms);
    fireEvent.click(screen.getByRole('checkbox', { name: /Li e aceito/ }));
    type(/Assinatura/, 'Maria Silva');
    click('Enviar pedido');

    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(submit).toHaveBeenCalledWith({
      input: expect.objectContaining({
        pet_id: 'p1',
        pet_name: 'Rex',
        shelter_club_id: 'c1',
        terms_signature_text: 'Maria Silva',
        applicant_form: expect.objectContaining({
          full_name: 'Maria Silva', living_arrangement: 'house', has_yard: true,
        }),
      }),
      actor: { uid: 'u1', displayName: 'Maria Silva', email: 'maria@demo.test' },
    });
    const link = await screen.findByRole('link', { name: 'Acompanhar meu pedido' });
    expect(link.getAttribute('href')).toBe('/adocoes/c1/app-1');
  });

  it('não avança sem o motivo nem envia sem assinatura', () => {
    renderPage();
    click('Continuar');
    expect(screen.getByText(/pelo menos 10 caracteres/)).toBeTruthy();
    type(/Por que você quer adotar Rex/, 'Temos espaço e tempo para cuidar.');
    click('Continuar');
    click('Enviar pedido');
    expect(screen.getByText(/marque o aceite/)).toBeTruthy();
    expect(submit).not.toHaveBeenCalled();
  });

  it('pet de tutor: envia o interesse com os dados, sem termo de abrigo', async () => {
    pet = { ...pet, owner_type: 'user', owner_id: 'tutor' };
    renderPage();
    type(/Por que você quer adotar Rex/, 'Temos espaço e tempo para cuidar.');
    click('Enviar pedido');
    await waitFor(() => expect(interest).toHaveBeenCalledWith(expect.objectContaining({
      petId: 'p1',
      applicantForm: expect.objectContaining({ phone: '51999990000' }),
    })));
    expect(submit).not.toHaveBeenCalled();
  });

  it('quem já tem pedido em aberto vai para o acompanhamento', () => {
    myApplications = [{ id: 'app-9', pet_id: 'p1', shelter_club_id: 'c1', status: 'under_review' }];
    renderPage();
    expect(screen.getByRole('link', { name: 'Acompanhar meu pedido' }).getAttribute('href')).toBe('/adocoes/c1/app-9');
  });
});
