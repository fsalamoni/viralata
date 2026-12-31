import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PetsOpsTable from './PetsOpsTable.jsx';

const PETS = [
  { id: 'p1', pet_seq: 42, name: 'Buddy', species: 'dog', size: 'medium', status: 'available', microchip: '981000111222333', observations: 'muito dócil' },
  { id: 'p2', pet_seq: 1, name: 'Luna', species: 'cat', size: 'small', status: 'adopted' },
  // Cadastro antigo, sem número.
  { id: 'p3', pet_code: 'VLT-000999', name: 'Rex', species: 'dog', size: 'large', status: 'in_process' },
];
const setup = (props) => render(<MemoryRouter><PetsOpsTable pets={PETS} {...props} /></MemoryRouter>);
const names = () => screen.getAllByTestId(/^pets-ops-id-/).map((a) => a.textContent);
const search = (value) => fireEvent.change(screen.getByLabelText(/Buscar pets/), { target: { value } });

describe('PetsOpsTable', () => {
  it('mostra um pet por linha, com número, link da gestão e atalhos das abas', () => {
    setup();
    expect(names()).toEqual(['Buddy', 'Luna', 'Rex']);
    expect(screen.getByText('#000042')).toBeInTheDocument();
    expect(screen.getByText('VLT-000999')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buddy' })).toHaveAttribute('href', '/pets/p1');
    expect(screen.getByRole('link', { name: 'Saúde de Buddy' })).toHaveAttribute('href', '/pets/p1?tab=health');
  });

  it('quem não cuida dos animais vai à página pública, sem atalhos', () => {
    setup({ canManage: false });
    expect(screen.getByRole('link', { name: 'Buddy' })).toHaveAttribute('href', '/pet/p1');
    expect(screen.queryByRole('link', { name: /Saúde de/ })).toBeNull();
  });

  it('busca em qualquer informação do cadastro, com ou sem acento', () => {
    setup();
    search('981000111222333');
    expect(names()).toEqual(['Buddy']);
    search('docil');
    expect(names()).toEqual(['Buddy']);
    search('#000001');
    expect(names()).toEqual(['Luna']);
  });

  it('filtra por situação e espécie, conta e limpa', () => {
    setup();
    fireEvent.change(screen.getByLabelText('Espécie'), { target: { value: 'dog' } });
    expect(names()).toEqual(['Buddy', 'Rex']);
    fireEvent.change(screen.getByLabelText('Situação'), { target: { value: 'in_process' } });
    expect(names()).toEqual(['Rex']);
    expect(screen.getByText('1 de 3 pets')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Limpar filtros/ }));
    expect(names()).toHaveLength(3);
  });

  it('ordena pela coluna e inverte no segundo toque', () => {
    setup();
    const sortByName = screen.getByRole('button', { name: 'Pet' });
    fireEvent.click(sortByName);
    expect(names()).toEqual(['Buddy', 'Luna', 'Rex']);
    fireEvent.click(sortByName);
    expect(names()).toEqual(['Rex', 'Luna', 'Buddy']);
  });

  it('avisa quando não há pets', () => {
    setup({ pets: [] });
    expect(screen.getByText('Nenhum pet cadastrado')).toBeInTheDocument();
  });
});
