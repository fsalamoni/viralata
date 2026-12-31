/**
 * @fileoverview TaskCard: uma tarefa na lista. O círculo conclui (ou reabre)
 * com um toque; o resto do cartão abre os detalhes.
 */
import { AlertTriangle, CalendarClock, CheckCircle2, Circle, Paperclip, User } from 'lucide-react';
import { cn } from '@/core/lib/utils';
import {
  TASK_PHASE, currentWait, formatTaskDate, isOpenTask, isTaskOverdue, isWaitOverdue,
} from '@/modules/shelter/domain/operational/tasks';

function Meta({ icon: Icon, late, children }) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1', late && 'font-semibold text-destructive')}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">{children}</span>
    </span>
  );
}

/** Prazo da tarefa e o que ela espera de fora. */
export function TaskDates({ task }) {
  const wait = currentWait(task);
  const late = isTaskOverdue(task);
  const lateWait = isWaitOverdue(task);
  return (
    <>
      {wait && (
        <Meta icon={lateWait ? AlertTriangle : CalendarClock} late={lateWait}>
          Esperando {wait.name}{wait.expected_return_at && `, até ${formatTaskDate(wait.expected_return_at)}`}
        </Meta>
      )}
      {task.due_at && isOpenTask(task) && (
        <Meta icon={late ? AlertTriangle : CalendarClock} late={late}>
          {late ? 'Venceu em' : 'Até'} {formatTaskDate(task.due_at)}
        </Meta>
      )}
    </>
  );
}

export default function TaskCard({ task, place, onOpen, onMove }) {
  const open = isOpenTask(task);
  const files = (task.attachments?.length || 0) + (task.completion_attachments?.length || 0);
  const Check = open ? Circle : CheckCircle2;
  return (
    <div
      data-testid={`task-card-${task.id}`}
      className="relative flex items-start gap-1 rounded-xl border border-border bg-card py-1 pl-1 pr-3 transition-shadow hover:shadow-md"
    >
      <button
        type="button"
        onClick={() => onMove(task, open ? TASK_PHASE.DONE : TASK_PHASE.PENDING)}
        aria-label={`${open ? 'Concluir' : 'Reabrir'} ${task.title}`}
        className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10"
      >
        <Check className="h-5 w-5" aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1 py-2.5">
        <button
          type="button"
          onClick={() => onOpen(task)}
          className={cn('block w-full break-words text-left text-sm font-semibold leading-snug text-foreground after:absolute after:inset-0', !open && 'text-muted-foreground line-through')}
        >
          {task.title}
        </button>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground empty:hidden">
          {place}
          {!place && task.responsible_name && <Meta icon={User}>{task.responsible_name}</Meta>}
          <TaskDates task={task} />
          {files > 0 && <Meta icon={Paperclip}>{files}<span className="sr-only"> anexos</span></Meta>}
        </div>
      </div>
    </div>
  );
}
