/**
 * @fileoverview TaskDialog: a tarefa aberta. Uma janela só, com três modos:
 * ver, editar e dizer o que a tarefa está esperando.
 */
import { useState } from 'react';
import { ChevronDown, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { todayISO } from '@/core/utils/time';
import { parseTimestamp } from '@/core/utils/timestamp';
import { Field, run } from '@/modules/shelter/components/operations/shared';
import { TASK_PHASE, TASK_PHASE_LABEL, phaseOf } from '@/modules/shelter/domain/operational/tasks';
import { useMoveTask, useTaskMutations } from '@/modules/shelter/hooks/useShelterTasks';
import { TaskAttachmentsList } from './TaskAttachmentsField';
import { TaskDates } from './TaskCard';
import TaskForm from './TaskForm';

const P = TASK_PHASE;
/** Botões de cada fase: o primeiro é o mais provável. */
const NEXT = {
  [P.PENDING]: [[P.DONE, 'Concluir'], [P.IN_DEVELOPMENT, 'Começar'], [P.AWAITING_THIRD_PARTY, 'Esperar retorno']],
  [P.IN_DEVELOPMENT]: [[P.DONE, 'Concluir'], [P.AWAITING_THIRD_PARTY, 'Esperar retorno'], [P.PENDING, 'Voltar para "A fazer"']],
  [P.AWAITING_THIRD_PARTY]: [[P.DONE, 'Concluir'], [P.IN_DEVELOPMENT, 'O retorno chegou'], [P.AWAITING_THIRD_PARTY, 'Esperar outro retorno']],
  [P.DONE]: [[P.PENDING, 'Reabrir'], [P.ARCHIVED, 'Arquivar']],
  [P.ARCHIVED]: [[P.PENDING, 'Reabrir']],
};

const when = (at) => parseTimestamp(at)?.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function WaitForm({ onSubmit, onCancel }) {
  const [name, setName] = useState('');
  const [until, setUntil] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit({ name, expected_return_at: until || null }); }} className="space-y-4">
      <Field id="wait-name" label="Quem ou o que vocês esperam">
        <Input id="wait-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Laudo da clínica" required maxLength={200} autoFocus />
      </Field>
      <Field id="wait-until" label="Até quando (opcional)" hint="Passou da data, a tarefa aparece no Início do painel.">
        <Input id="wait-until" type="date" min={todayISO()} value={until} onChange={(e) => setUntil(e.target.value)} />
      </Field>
      <DialogFooter className="gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Voltar</Button>
        <Button type="submit">Esperar retorno</Button>
      </DialogFooter>
    </form>
  );
}

function TaskView({ task, canManage, onMove, onEdit, onDelete }) {
  const files = [...(task.attachments || []), ...(task.completion_attachments || [])];
  const phase = phaseOf(task);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground empty:hidden"><TaskDates task={task} /></div>
      {task.description && <p className="whitespace-pre-wrap break-words text-sm text-foreground">{task.description}</p>}
      {task.completion_note && <p className="text-sm text-foreground"><strong>O que foi feito:</strong> {task.completion_note}</p>}
      {task.archive_reason && <p className="text-sm text-foreground"><strong>Por que foi arquivada:</strong> {task.archive_reason}</p>}
      <TaskAttachmentsList items={files} className="flex flex-wrap gap-2" />

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {NEXT[phase].map(([to, label], i) => (
          <Button key={to} variant={i ? 'outline' : 'default'} onClick={() => onMove(to)}>{label}</Button>
        ))}
      </div>

      <details className="group border-t border-border pt-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          Histórico
        </summary>
        <ol className="space-y-2 pb-2">
          {[...(task.activity || [])].reverse().map((a) => (
            <li key={a.id} className="text-sm text-foreground">
              {a.message}
              <span className="block text-xs text-muted-foreground">{[a.by_name, when(a.at)].filter(Boolean).join(', ')}</span>
            </li>
          ))}
        </ol>
      </details>

      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={onEdit}><Pencil className="h-4 w-4" aria-hidden="true" />Editar</Button>
        <span className="flex gap-2">
          {phase !== P.DONE && phase !== P.ARCHIVED && <Button variant="ghost" size="sm" onClick={() => onMove(P.ARCHIVED)}>Arquivar</Button>}
          {canManage && (
            <Button variant="ghost" size="sm" className="text-destructive" onClick={onDelete}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />Excluir
            </Button>
          )}
        </span>
      </div>
    </div>
  );
}

export default function TaskDialog({ task, clubId, actor, canManage = false, startWaiting = false, onClose }) {
  const [mode, setMode] = useState(startWaiting ? 'wait' : 'view');
  const { updateTask, deleteTask } = useTaskMutations(clubId, actor);
  const move = useMoveTask(clubId, actor);
  const back = () => (startWaiting ? onClose() : setMode('view'));

  const moveTo = (toPhase, wait) => {
    if (toPhase === P.AWAITING_THIRD_PARTY && !wait) { setMode('wait'); return; }
    onClose();
    move(task, toPhase, wait);
  };
  const save = async (payload) => {
    if (await run(updateTask, { task, payload }, 'Tarefa salva')) setMode('view');
  };
  const remove = async () => {
    const ok = await confirmDialog({
      title: 'Excluir esta tarefa?',
      description: 'Ela some para a equipe toda, com o histórico. Para só tirar do caminho, use Arquivar.',
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (ok && await run(deleteTask, task, 'Tarefa excluída')) onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="break-words pr-6">{mode === 'edit' ? 'Editar tarefa' : task.title}</DialogTitle>
          <DialogDescription>{TASK_PHASE_LABEL[phaseOf(task)]}, {task.responsible_name ? `com ${task.responsible_name}` : 'sem ninguém ainda'}</DialogDescription>
        </DialogHeader>
        {mode === 'edit' && (
          <TaskForm clubId={clubId} actor={actor} task={task} pending={updateTask.isPending} submitLabel="Salvar" onSubmit={save} onCancel={back} />
        )}
        {mode === 'wait' && <WaitForm onSubmit={(wait) => moveTo(P.AWAITING_THIRD_PARTY, wait)} onCancel={back} />}
        {mode === 'view' && <TaskView task={task} canManage={canManage} onMove={moveTo} onEdit={() => setMode('edit')} onDelete={remove} />}
      </DialogContent>
    </Dialog>
  );
}
