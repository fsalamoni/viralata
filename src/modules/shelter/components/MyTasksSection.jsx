/**
 * @fileoverview MyTasksSection: tarefas abertas em que a pessoa é responsável,
 * em todos os abrigos (quadro "Tarefas" do painel do abrigo).
 */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckSquare, ChevronRight, Clock } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/core/lib/utils';
import { useClubs } from '@/modules/organizations/hooks/useClubs';
import { TASK_PHASE_LABEL, formatTaskDate, isTaskOverdue } from '@/modules/shelter/domain/operational/tasks';
import { useMyShelterTasks } from '@/modules/shelter/hooks/useShelterTasks';

export function MyTasksSection({ userUid }) {
  const { data: tasks = [], isLoading, isError } = useMyShelterTasks(userUid);
  const { data: clubs = [] } = useClubs();
  const names = useMemo(() => new Map(clubs.map((c) => [c.id, c.name])), [clubs]);

  return (
    <section className="arena-section-card rounded-[24px] p-6 lg:p-7">
      <div className="arena-section-card-header">
        <h3 className="arena-section-card-title flex items-center gap-2 text-base font-bold">
          <CheckSquare className="h-[19px] w-[19px] text-primary" aria-hidden="true" /> Minhas tarefas
        </h3>
        <p className="arena-section-card-description">Tarefas dos abrigos que estão com você.</p>
      </div>
      <div className="arena-section-card-body p-0">
        {isLoading && <Skeleton className="h-16 w-full" />}
        {isError && <p className="text-sm text-muted-foreground">Não foi possível carregar suas tarefas agora. Tente de novo em instantes.</p>}
        {!isLoading && !isError && tasks.length === 0 && (
          <EmptyState
            icon={CheckSquare}
            title="Nenhuma tarefa com você"
            description="Quando um abrigo colocar você como responsável por uma tarefa, ela aparece aqui."
          />
        )}
        <ul className="space-y-2">
          {tasks.map((task) => {
            const overdue = isTaskOverdue(task);
            const DueIcon = overdue ? AlertCircle : Clock;
            return (
              <li key={`${task.shelter_club_id}-${task.id}`}>
                <Link
                  to={`/organizacoes/${task.shelter_club_id}/admin?tab=tasks`}
                  className="flex min-h-11 items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:bg-secondary/30"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-foreground">{task.title}</span>
                    <span className="block text-sm text-muted-foreground">
                      {names.get(task.shelter_club_id) || 'Abrigo'} · {TASK_PHASE_LABEL[task.phase] || task.phase}
                    </span>
                    {task.due_at && (
                      <span className={cn('mt-0.5 inline-flex items-center gap-1 text-sm', overdue ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
                        <DueIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        {overdue ? 'Venceu em' : 'Prazo'} {formatTaskDate(task.due_at)}
                      </span>
                    )}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export default MyTasksSection;
