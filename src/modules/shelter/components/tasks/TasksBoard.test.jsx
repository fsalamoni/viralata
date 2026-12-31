import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('@/modules/shelter/hooks/useShelterTasks', () => ({
  useShelterTasks: () => ({
    data: [
      { id: 't1', phase: 'pending', title: 'Comprar ração', created_by_name: 'Ana', created_at: new Date().toISOString(), activity: [] },
      { id: 't2', phase: 'awaiting_third_party', title: 'Laudo veterinário', created_by_name: 'João', created_at: new Date().toISOString(), activity: [], third_parties: [{ id: 'tp1', name: 'VetX', expected_return_at: '2020-01-01' }] },
    ],
    isLoading: false,
  }),
  useTaskMutations: () => ({
    createTask: { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false },
    moveTask: { mutate: vi.fn(), mutateAsync, isPending: false },
    addThirdParty: { mutateAsync: vi.fn(), isPending: false },
    editTask: { mutateAsync: vi.fn(), isPending: false },
    deleteTask: { mutateAsync: vi.fn(), isPending: false },
  }),
  useTaskLogs: () => ({ data: [], isLoading: false }),
}));

const mutateAsync = vi.hoisted(() => vi.fn());
vi.mock('@/modules/organizations/hooks/useClubs', () => ({
  useClubMembers: () => ({ data: [{ user_id: 'u2', display_name: 'Bia' }] }),
}));

import TasksBoard from './TasksBoard.jsx';

describe('TasksBoard', () => {
  it('renderiza as 5 fases fixas e as tarefas nas colunas certas', () => {
    render(<TasksBoard clubId="c1" actor={{ uid: 'u1', name: 'Ana' }} canManage />);
    expect(screen.getByText('Pendentes')).toBeInTheDocument();
    expect(screen.getByText('Em andamento')).toBeInTheDocument();
    expect(screen.getByText('Aguardando terceiros')).toBeInTheDocument();
    expect(screen.getByText('Concluídas')).toBeInTheDocument();
    expect(screen.getByText('Arquivadas')).toBeInTheDocument();
    expect(screen.getByTestId('task-card-t1')).toBeInTheDocument();
    expect(screen.getByTestId('task-card-t2')).toBeInTheDocument();
  });

  it('sinaliza prazo de terceiro vencido no card', () => {
    render(<TasksBoard clubId="c1" actor={{ uid: 'u1', name: 'Ana' }} canManage />);
    // t2 tem terceiro com expected_return_at no passado → badge "vencido"
    const card = screen.getByTestId('task-card-t2');
    expect(card.textContent).toMatch(/vencido/i);
  });

  it('move sem arrastar e liga a tarefa à conta da pessoa escolhida', async () => {
    render(<TasksBoard clubId="c1" actor={{ uid: 'u1', name: 'Ana' }} canManage />);
    fireEvent.click(screen.getByText('Comprar ração'));
    fireEvent.click(await screen.findByRole('button', { name: 'Em andamento' }));
    const who = await screen.findByLabelText(/Responsável/);
    expect(who.value).toBe('Ana');
    fireEvent.change(who, { target: { value: 'Bia' } });
    fireEvent.submit(who.closest('form'));
    expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
      taskId: 't1', toPhase: 'in_development', data: { responsible_uid: 'u2', responsible_name: 'Bia' },
    }));
  });

  it('oferece criar nova tarefa (toolbar + coluna Pendentes)', () => {
    render(<TasksBoard clubId="c1" actor={{ uid: 'u1', name: 'Ana' }} canManage />);
    expect(screen.getAllByRole('button', { name: /Nova tarefa/i }).length).toBeGreaterThanOrEqual(1);
  });
});
