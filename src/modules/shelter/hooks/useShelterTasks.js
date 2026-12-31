/**
 * @fileoverview Tarefas do abrigo: listas, mudanças e o "Desfazer".
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { run } from '@/modules/shelter/components/operations/shared';
import { TASK_PHASE } from '@/modules/shelter/domain/operational/tasks';
import * as svc from '../services/shelterTaskService';

const KEY = 'shelter-tasks';

export function useShelterTasks(clubId) {
  return useQuery({
    queryKey: [KEY, clubId],
    queryFn: () => svc.listTasks(clubId),
    enabled: Boolean(clubId),
    staleTime: 15_000,
  });
}

export function useArchivedTasks(clubId, enabled) {
  return useQuery({
    queryKey: [KEY, clubId, 'archived'],
    queryFn: () => svc.listArchivedTasks(clubId),
    enabled: Boolean(clubId && enabled),
    staleTime: 15_000,
  });
}

/** Tarefas abertas da pessoa, em todos os abrigos. */
export function useMyShelterTasks(uid) {
  return useQuery({
    queryKey: [KEY, 'mine', uid],
    queryFn: () => svc.listMyTasks(uid),
    enabled: Boolean(uid),
    staleTime: 15_000,
  });
}

export function useTaskMutations(clubId, actor) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: [KEY] });
  return {
    createTask: useMutation({ mutationFn: (payload) => svc.createTask(clubId, actor, payload), onSuccess: refresh }),
    updateTask: useMutation({ mutationFn: ({ task, payload }) => svc.updateTask(clubId, task, actor, payload), onSuccess: refresh }),
    deleteTask: useMutation({ mutationFn: (task) => svc.deleteTask(clubId, task, actor), onSuccess: refresh }),
    moveTask: useMutation({
      mutationFn: ({ task, toPhase, wait }) => svc.moveTask(clubId, task, actor, { toPhase, wait }),
      // A tarefa muda de lugar na hora; se falhar, a lista é relida e ela volta.
      onMutate: ({ task, toPhase }) => {
        qc.setQueriesData({ queryKey: [KEY] }, (list) => list?.map((t) => (t.id === task.id ? { ...t, phase: toPhase } : t)));
      },
      onSettled: refresh,
    }),
  };
}

const MOVED = {
  [TASK_PHASE.PENDING]: 'A tarefa voltou para "A fazer"',
  [TASK_PHASE.IN_DEVELOPMENT]: 'Tarefa em andamento',
  [TASK_PHASE.AWAITING_THIRD_PARTY]: 'Tarefa esperando retorno',
  [TASK_PHASE.DONE]: 'Tarefa concluída',
  [TASK_PHASE.ARCHIVED]: 'Tarefa arquivada',
};

/** Muda a fase com um toque, sem perguntar antes: o aviso traz "Desfazer". */
export function useMoveTask(clubId, actor) {
  const { moveTask } = useTaskMutations(clubId, actor);
  return async (task, toPhase, wait) => {
    if (!await run(moveTask, { task, toPhase, wait })) return false;
    toast.success(MOVED[toPhase], {
      action: { label: 'Desfazer', onClick: () => run(moveTask, { task, toPhase: task.phase }) },
    });
    return true;
  };
}
