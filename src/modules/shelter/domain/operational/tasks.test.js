import { describe, expect, it } from 'vitest';
import {
  buildActivity, currentWait, formatTaskDate, isOpenTask, isTaskOverdue, isWaitOverdue, phaseOf, sortTasks, taskSchema, waitSchema,
} from './tasks.js';

const at = (text) => new Date(text).getTime();

describe('tarefas do abrigo', () => {
  it('só o título é obrigatório', () => {
    expect(() => taskSchema.parse({ title: ' a ' })).toThrow();
    expect(taskSchema.parse({ title: ' Comprar ração ' })).toEqual({
      title: 'Comprar ração', description: '', due_at: null, responsible_uid: null, responsible_name: null, attachments: [],
    });
    expect(() => waitSchema.parse({ name: '' })).toThrow();
    expect(waitSchema.parse({ name: 'Laudo' })).toEqual({ name: 'Laudo', expected_return_at: null });
  });

  it('fase desconhecida conta como "A fazer"', () => {
    expect(phaseOf({ phase: 'todo' })).toBe('pending');
    expect(isOpenTask({ phase: 'todo' })).toBe(true);
    expect(isOpenTask({ phase: 'archived' })).toBe(false);
  });

  it('prazo só com a data vale até o fim do dia e aparece no dia certo', () => {
    const task = { due_at: '2026-08-07', phase: 'pending' };
    expect(isTaskOverdue(task, at('2026-08-07T18:00:00'))).toBe(false);
    expect(isTaskOverdue(task, at('2026-08-08T00:30:00'))).toBe(true);
    expect(isTaskOverdue({ ...task, phase: 'done' }, at('2026-08-09T00:00:00'))).toBe(false);
    expect(isTaskOverdue({ phase: 'pending' })).toBe(false);
    expect(formatTaskDate('2026-08-07')).toBe('07/08/2026');
  });

  it('só o último retorno esperado conta, e só enquanto a tarefa espera', () => {
    const task = {
      phase: 'awaiting_third_party',
      third_parties: [{ name: 'Clínica', expected_return_at: '2026-08-01' }, { name: 'Cartório', expected_return_at: '2026-08-20' }],
    };
    expect(currentWait(task).name).toBe('Cartório');
    expect(isWaitOverdue(task, at('2026-08-07T12:00:00'))).toBe(false);
    expect(isWaitOverdue(task, at('2026-08-21T12:00:00'))).toBe(true);
    expect(currentWait({ ...task, phase: 'in_development' })).toBe(null);
    expect(isWaitOverdue({ phase: 'awaiting_third_party' })).toBe(false);
  });

  it('abertas pelo prazo mais próximo; concluídas pela última', () => {
    const open = [
      { id: 'velha', phase: 'pending', created_at: '2026-08-01T00:00:00Z' },
      { id: 'nova', phase: 'pending', created_at: '2026-08-05T00:00:00Z' },
      { id: 'prazo', phase: 'pending', created_at: '2026-07-01T00:00:00Z', due_at: '2026-08-30' },
    ];
    expect(sortTasks(open).map((t) => t.id)).toEqual(['prazo', 'nova', 'velha']);
    const done = [{ id: 'a', phase: 'done', done_at: '2026-08-01' }, { id: 'b', phase: 'done', done_at: '2026-08-02' }];
    expect(sortTasks(done).map((t) => t.id)).toEqual(['b', 'a']);
  });

  it('o histórico diz quem fez e quando', () => {
    const entry = buildActivity('created', { uid: 'u1', name: 'Ana' }, 'Criou a tarefa');
    expect(entry).toMatchObject({ type: 'created', by_uid: 'u1', by_name: 'Ana', message: 'Criou a tarefa' });
    expect(entry.id).not.toBe(buildActivity('created', null, '').id);
  });
});
