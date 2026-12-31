/**
 * @fileoverview TasksBoard: tarefas da equipe. No celular, uma fase por vez; no
 * computador, quatro colunas em que dá para arrastar com o mouse.
 */
import { useMemo, useState } from 'react';
import {
  DndContext, DragOverlay, MouseSensor, closestCorners, useDraggable, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core';
import { ListTodo, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { cn } from '@/core/lib/utils';
import { QueryState, run } from '@/modules/shelter/components/operations/shared';
import { OPEN_PHASES, TASK_PHASE, TASK_PHASE_LABEL, phaseOf, sortTasks } from '@/modules/shelter/domain/operational/tasks';
import { useArchivedTasks, useMoveTask, useShelterTasks, useTaskMutations } from '@/modules/shelter/hooks/useShelterTasks';
import TaskCard from './TaskCard';
import TaskDialog from './TaskDialog';
import TaskForm from './TaskForm';

const COLUMNS = [...OPEN_PHASES, TASK_PHASE.DONE];
const EMPTY = {
  [TASK_PHASE.PENDING]: 'Nada a fazer por aqui.',
  [TASK_PHASE.IN_DEVELOPMENT]: 'Nenhuma tarefa em andamento.',
  [TASK_PHASE.AWAITING_THIRD_PARTY]: 'Nada esperando retorno de fora.',
  [TASK_PHASE.DONE]: 'As tarefas concluídas aparecem aqui.',
  [TASK_PHASE.ARCHIVED]: 'Nenhuma tarefa arquivada.',
};

function DraggableCard({ task, ...props }) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  return (
    <li ref={setNodeRef} {...listeners} className={cn(isDragging && 'opacity-40')}>
      <TaskCard task={task} {...props} />
    </li>
  );
}

function Column({ phase, tasks, shown, ...card }) {
  const { setNodeRef, isOver } = useDroppable({ id: phase });
  return (
    <section
      ref={setNodeRef}
      aria-label={TASK_PHASE_LABEL[phase]}
      data-testid={`task-col-${phase}`}
      className={cn('min-w-0 lg:block lg:min-h-48 lg:rounded-2xl lg:bg-secondary/40 lg:p-3', !shown && 'hidden', isOver && 'lg:ring-2 lg:ring-primary')}
    >
      <h3 className="mb-3 hidden items-center justify-between gap-2 text-sm font-bold text-foreground lg:flex">
        {TASK_PHASE_LABEL[phase]}
        <span className="font-semibold text-muted-foreground">{tasks.length}</span>
      </h3>
      {tasks.length === 0
        ? <p className="py-6 text-center text-sm text-muted-foreground">{EMPTY[phase]}</p>
        : <ul className="space-y-2">{tasks.map((t) => <DraggableCard key={t.id} task={t} {...card} />)}</ul>}
    </section>
  );
}

export default function TasksBoard({ clubId, actor, canManage = false }) {
  const [phase, setPhase] = useState(TASK_PHASE.PENDING);
  const [onlyMine, setOnlyMine] = useState(false);
  const [creating, setCreating] = useState(false);
  const [opened, setOpened] = useState(null); // { id, startWaiting }
  const [dragged, setDragged] = useState(null);

  const archivedView = phase === TASK_PHASE.ARCHIVED;
  const active = useShelterTasks(clubId);
  const archived = useArchivedTasks(clubId, archivedView);
  const { createTask } = useTaskMutations(clubId, actor);
  const move = useMoveTask(clubId, actor);
  // Só mouse: no celular, arrastar com o dedo é rolar a página.
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }));

  const tasks = useMemo(() => active.data || [], [active.data]);
  const mine = (t) => !onlyMine || t.responsible_uid === actor.uid;
  const inPhase = (p) => sortTasks((p === TASK_PHASE.ARCHIVED ? archived.data || [] : tasks).filter((t) => phaseOf(t) === p && mine(t)));
  const openTask = opened && [...tasks, ...(archived.data || [])].find((t) => t.id === opened.id);
  const card = { onOpen: (t) => setOpened({ id: t.id }), onMove: move };

  const drop = ({ active: from, over }) => {
    setDragged(null);
    const task = tasks.find((t) => t.id === from.id);
    if (!task || !over || over.id === phaseOf(task)) return;
    if (over.id === TASK_PHASE.AWAITING_THIRD_PARTY) setOpened({ id: task.id, startWaiting: true });
    else move(task, over.id);
  };
  const create = async (payload) => {
    if (await run(createTask, payload, 'Tarefa criada')) { setCreating(false); setPhase(TASK_PHASE.PENDING); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-foreground">Tarefas da equipe</h2>
        <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" aria-hidden="true" />Nova tarefa</Button>
      </div>

      <QueryState queries={[active]} what="as tarefas">
        {() => (tasks.length === 0 && !archivedView ? (
          <EmptyState
            icon={ListTodo}
            title="Nenhuma tarefa por aqui"
            description="Anote o que precisa ser feito e diga quem faz. A pessoa recebe um aviso."
            action={(
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setCreating(true)}>Criar a primeira tarefa</Button>
                <Button variant="ghost" onClick={() => setPhase(TASK_PHASE.ARCHIVED)}>Ver arquivadas</Button>
              </div>
            )}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <FilterChipsRow
                field="task-phase"
                ariaLabel="Fase das tarefas"
                className="flex-nowrap lg:hidden"
                value={phase}
                onChange={setPhase}
                options={[
                  ...COLUMNS.map((p) => ({ value: p, label: `${TASK_PHASE_LABEL[p]} (${inPhase(p).length})` })),
                  { value: TASK_PHASE.ARCHIVED, label: TASK_PHASE_LABEL[TASK_PHASE.ARCHIVED] },
                ]}
              />
              <Button size="sm" variant={onlyMine ? 'default' : 'outline'} aria-pressed={onlyMine} onClick={() => setOnlyMine(!onlyMine)}>Só as minhas</Button>
              <Button size="sm" variant="ghost" className="hidden lg:inline-flex" onClick={() => setPhase(archivedView ? TASK_PHASE.PENDING : TASK_PHASE.ARCHIVED)}>
                {archivedView ? 'Voltar ao quadro' : 'Ver arquivadas'}
              </Button>
            </div>
            {archivedView ? (
              <QueryState queries={[archived]} what="as tarefas arquivadas">
                {() => (
                  <ul className="space-y-2 lg:max-w-2xl">
                    {inPhase(TASK_PHASE.ARCHIVED).map((t) => <li key={t.id}><TaskCard task={t} {...card} /></li>)}
                    {inPhase(TASK_PHASE.ARCHIVED).length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">{EMPTY[TASK_PHASE.ARCHIVED]}</li>}
                  </ul>
                )}
              </QueryState>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCorners}
                onDragStart={(e) => setDragged(tasks.find((t) => t.id === e.active.id))}
                onDragEnd={drop}
                onDragCancel={() => setDragged(null)}
              >
                <div className="lg:grid lg:grid-cols-4 lg:items-start lg:gap-3">
                  {COLUMNS.map((p) => <Column key={p} phase={p} tasks={inPhase(p)} shown={phase === p} {...card} />)}
                </div>
                <DragOverlay>{dragged && <TaskCard task={dragged} {...card} />}</DragOverlay>
              </DndContext>
            )}
          </>
        ))}
      </QueryState>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nova tarefa</DialogTitle>
            <DialogDescription>A equipe toda vê. Quem ficar com a tarefa recebe um aviso.</DialogDescription>
          </DialogHeader>
          <TaskForm clubId={clubId} actor={actor} pending={createTask.isPending} submitLabel="Criar tarefa" onSubmit={create} />
        </DialogContent>
      </Dialog>

      {openTask && (
        <TaskDialog
          key={`${opened.id}-${opened.startWaiting}`}
          task={openTask}
          clubId={clubId}
          actor={actor}
          canManage={canManage}
          startWaiting={opened.startWaiting}
          onClose={() => setOpened(null)}
        />
      )}
    </div>
  );
}
