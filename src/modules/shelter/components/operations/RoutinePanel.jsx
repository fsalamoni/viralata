/** Rotinas do dia: um toque marca, e cada dia começa em branco. */
import React, { useState } from 'react';
import { Check, ClipboardCheck, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useConfirm } from '@/components/ui/confirm-provider';
import { cn } from '@/core/lib/utils';
import {
  ROUTINE_KIND_LABEL, formatDay, routineHistory, routineState,
} from '../../domain/operational/routines';
import { useDeleteRoutine, useMarkItem, useSaveRoutine } from '../../hooks/useShelterOperations';
import { Choice, Field, Section, run } from './shared';

/** Pontos de partida: quem abre pela primeira vez edita em vez de escrever do zero. */
const MODELS = [
  { title: 'Abertura da manhã', kind: 'opening', items: ['Conferir se todos os animais estão bem', 'Trocar a água', 'Servir a ração', 'Dar os remédios da manhã'] },
  { title: 'Limpeza', kind: 'cleaning', items: ['Limpar canis e gatis', 'Trocar camas e cobertores', 'Lavar os potes', 'Retirar o lixo'] },
  { title: 'Fechamento', kind: 'closing', items: ['Servir a ração da noite', 'Dar os remédios da noite', 'Conferir portões e trancas', 'Apagar as luzes'] },
];

function RoutineForm({ clubId, routine, onClose }) {
  const save = useSaveRoutine(clubId);
  const [title, setTitle] = useState(routine.title);
  const [kind, setKind] = useState(routine.kind);
  const [text, setText] = useState(routine.items.map((i) => i.title || i).join('\n'));

  const submit = async (e) => {
    e.preventDefault();
    const items = text.split('\n').map((t) => t.trim()).filter(Boolean);
    const current = routine.id ? routine : null;
    if (await run(save, { current, input: { title, kind, items } }, 'Rotina salva.')) onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{routine.id ? 'Editar rotina' : 'Nova rotina'}</DialogTitle>
          <DialogDescription>Escreva uma vez. A lista recomeça em branco todos os dias.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field id="routine-title" label="Nome">
            <Input id="routine-title" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Abertura da manhã" />
          </Field>
          <Field id="routine-kind" label="Tipo">
            <Choice id="routine-kind" value={kind} onChange={setKind} options={Object.entries(ROUTINE_KIND_LABEL)} />
          </Field>
          <Field id="routine-items" label="O que precisa ser feito" hint="Um item por linha.">
            <Textarea id="routine-items" rows={8} required value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={save.isPending}>Salvar rotina</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RoutineCard({ clubId, routine, runs, today, onEdit }) {
  const mark = useMarkItem(clubId);
  const remove = useDeleteRoutine(clubId);
  const confirm = useConfirm();
  const state = routineState(routine, runs.find((r) => r.routine_id === routine.id && r.date === today));
  const history = routineHistory(routine.id, runs, today);

  const handleDelete = async () => {
    const ok = await confirm({
      title: `Excluir "${routine.title}"?`,
      description: 'A rotina deixa de aparecer para toda a equipe.',
      confirmLabel: 'Excluir',
    });
    if (ok) await run(remove, routine, 'Rotina excluída.');
  };

  return (
    <article className="rounded-2xl border p-4" aria-label={routine.title}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-semibold">{routine.title}</h4>
          <p className="text-xs text-muted-foreground">{ROUTINE_KIND_LABEL[routine.kind]}</p>
        </div>
        <Badge variant={state.complete ? 'default' : 'outline'}>{state.done} de {state.total}</Badge>
      </div>

      <ul className="mt-3 space-y-1">
        {state.items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={Boolean(item.done)}
              disabled={mark.isPending}
              onClick={() => run(mark, { routine, itemId: item.id, date: today, done: !item.done })}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-md border',
                item.done && 'border-primary bg-primary text-primary-foreground',
              )}>
                {item.done && <Check className="h-4 w-4" aria-hidden="true" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn(item.done && 'text-muted-foreground line-through')}>{item.title}</span>
                {item.done && (
                  <span className="block text-xs text-muted-foreground">
                    {item.done.by_name}, {new Date(item.done.at_ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {history.length > 0 && (
        <div className="mt-3 border-t pt-3">
          <p className="mb-1.5 text-xs text-muted-foreground">Últimos dias</p>
          <div className="flex flex-wrap gap-1.5">
            {history.map((h) => (
              <Badge key={h.date} variant={h.complete ? 'secondary' : 'outline'}>
                {formatDay(h.date).slice(0, 5)}: {h.done} de {h.total}
              </Badge>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 flex justify-end gap-1">
        <Button size="sm" variant="ghost" onClick={() => onEdit(routine)}><Pencil className="mr-1.5 h-4 w-4" /> Editar</Button>
        <Button size="sm" variant="ghost" onClick={handleDelete} disabled={remove.isPending}><Trash2 className="mr-1.5 h-4 w-4" /> Excluir</Button>
      </div>
    </article>
  );
}

export function RoutinePanel({ clubId, routines, runs, today }) {
  const [editing, setEditing] = useState(null);
  const start = (model) => setEditing(model || { title: '', kind: 'opening', items: [] });

  return (
    <Section
      title="Rotinas de hoje"
      description="Toque no item quando terminar. Fica registrado quem fez e a que horas."
      action={routines.length > 0 && <Button size="sm" onClick={() => start()}><Plus className="mr-1.5 h-4 w-4" /> Nova rotina</Button>}
    >
      {routines.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Nenhuma rotina ainda"
          description="Comece por um modelo e ajuste para o seu abrigo."
          action={(
            <div className="flex flex-wrap justify-center gap-2">
              {MODELS.map((m) => <Button key={m.title} size="sm" variant="outline" onClick={() => start(m)}>{m.title}</Button>)}
              <Button size="sm" onClick={() => start()}><Plus className="mr-1.5 h-4 w-4" /> Em branco</Button>
            </div>
          )}
        />
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2">
          {routines.map((r) => (
            <RoutineCard key={r.id} clubId={clubId} routine={r} runs={runs} today={today} onEdit={setEditing} />
          ))}
        </div>
      )}
      {editing && <RoutineForm clubId={clubId} routine={editing} onClose={() => setEditing(null)} />}
    </Section>
  );
}
