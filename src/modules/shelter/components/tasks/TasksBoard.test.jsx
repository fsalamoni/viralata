import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const svc = vi.hoisted(() => ({
  listTasks: vi.fn(), listArchivedTasks: vi.fn(), createTask: vi.fn(), updateTask: vi.fn(), moveTask: vi.fn(), deleteTask: vi.fn(),
}));
vi.mock('@/modules/shelter/services/shelterTaskService', () => svc);
vi.mock('@/modules/organizations/hooks/useClubs', () => ({
  useClubMembers: () => ({ data: [{ user_id: 'u1', user_name: 'Ana' }, { user_id: 'u2', user_name: 'Bia' }] }),
}));

import TasksBoard from './TasksBoard.jsx';

const actor = { uid: 'u1', name: 'Ana' };
const TASKS = [
  { id: 't1', phase: 'pending', title: 'Comprar ração' },
  { id: 't2', phase: 'awaiting_third_party', title: 'Laudo da Luna', third_parties: [{ id: 'w', name: 'Clínica', expected_return_at: '2020-01-01' }] },
];
const show = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <TasksBoard clubId="c1" actor={actor} canManage />
  </QueryClientProvider>,
);

describe('TasksBoard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    svc.listTasks.mockResolvedValue(TASKS);
    svc.moveTask.mockResolvedValue();
    svc.createTask.mockResolvedValue('novo');
  });

  it('põe cada tarefa na sua fase e mostra o que está sendo esperado', async () => {
    show();
    expect(within(await screen.findByTestId('task-col-pending')).getByText('Comprar ração')).toBeInTheDocument();
    expect(within(screen.getByTestId('task-col-awaiting_third_party')).getByText(/Esperando Clínica, até 01\/01\/2020/)).toBeInTheDocument();
  });

  it('conclui com um toque', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Concluir Comprar ração' }));
    await waitFor(() => expect(svc.moveTask).toHaveBeenCalledWith('c1', expect.objectContaining({ id: 't1' }), actor, { toPhase: 'done', wait: undefined }));
  });

  it('pergunta o que se espera antes de mudar para "Esperando retorno"', async () => {
    show();
    fireEvent.click(await screen.findByText('Comprar ração'));
    fireEvent.click(await screen.findByRole('button', { name: 'Esperar retorno' }));
    fireEvent.change(await screen.findByLabelText('Quem ou o que vocês esperam'), { target: { value: 'Entrega da loja' } });
    fireEvent.click(screen.getByRole('button', { name: 'Esperar retorno' }));
    await waitFor(() => expect(svc.moveTask).toHaveBeenCalledWith('c1', expect.objectContaining({ id: 't1' }), actor, {
      toPhase: 'awaiting_third_party', wait: { name: 'Entrega da loja', expected_return_at: null },
    }));
  });

  it('cria só com o título', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Nova tarefa' }));
    fireEvent.change(await screen.findByLabelText('O que precisa ser feito'), { target: { value: 'Dar banho no Rex' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar tarefa' }));
    await waitFor(() => expect(svc.createTask).toHaveBeenCalledWith('c1', actor, expect.objectContaining({ title: 'Dar banho no Rex', responsible_uid: null, responsible_name: null })));
  });

  it('falha ao carregar não vira quadro vazio', async () => {
    svc.listTasks.mockRejectedValue(new Error('offline'));
    show();
    expect(await screen.findByText('Não foi possível carregar as tarefas')).toBeInTheDocument();
  });
});
