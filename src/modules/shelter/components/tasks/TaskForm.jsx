/**
 * @fileoverview TaskForm: criar e editar uma tarefa. Só o título é obrigatório;
 * detalhes e anexos ficam recolhidos.
 */
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DialogFooter } from '@/components/ui/dialog';
import { Choice, Field } from '@/modules/shelter/components/operations/shared';
import { useClubMembers } from '@/modules/organizations/hooks/useClubs';
import TaskAttachmentsField from './TaskAttachmentsField';

const NOBODY = 'nobody';
const OTHER = 'other';

export default function TaskForm({ clubId, actor, task, pending, submitLabel, onSubmit, onCancel }) {
  const { data: members = [] } = useClubMembers(clubId);
  const [title, setTitle] = useState(task?.title || '');
  const [who, setWho] = useState(task?.responsible_uid || (task?.responsible_name ? OTHER : NOBODY));
  const [otherName, setOtherName] = useState(task?.responsible_uid ? '' : task?.responsible_name || '');
  const [dueAt, setDueAt] = useState((task?.due_at || '').slice(0, 10));
  const [description, setDescription] = useState(task?.description || '');
  const [attachments, setAttachments] = useState(task?.attachments || []);

  const people = members.filter((m) => m.user_id !== actor.uid && m.user_name).map((m) => [m.user_id, m.user_name.trim()]);
  // Quem saiu da equipe continua aparecendo na tarefa que já era sua.
  if (task?.responsible_uid && task.responsible_uid !== actor.uid && !people.some(([uid]) => uid === task.responsible_uid)) {
    people.push([task.responsible_uid, task.responsible_name]);
  }
  const names = new Map([...people, [actor.uid, actor.name], [OTHER, otherName]]);

  const submit = (e) => {
    e.preventDefault();
    onSubmit({
      title,
      description,
      due_at: dueAt || null,
      responsible_uid: who === NOBODY || who === OTHER ? null : who,
      responsible_name: names.get(who) || null,
      attachments,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field id="task-title" label="O que precisa ser feito">
        <Input id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Levar a Luna ao veterinário" required minLength={2} maxLength={200} autoFocus={!task} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="task-who" label="Quem faz">
          <Choice
            id="task-who"
            value={who}
            onChange={setWho}
            options={[[NOBODY, 'Ninguém ainda'], [actor.uid, 'Eu'], ...people, [OTHER, 'Outra pessoa']]}
          />
        </Field>
        <Field id="task-due" label="Até quando (opcional)">
          <Input id="task-due" type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
        </Field>
      </div>
      {who === OTHER && (
        <Field id="task-other" label="Nome da pessoa" hint="Ela não recebe aviso, porque não faz parte da equipe no app.">
          <Input id="task-other" value={otherName} onChange={(e) => setOtherName(e.target.value)} required maxLength={160} />
        </Field>
      )}
      <details className="group" open={Boolean(description || attachments.length) || undefined}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          Detalhes e anexos
        </summary>
        <div className="space-y-4 pt-2">
          <Field id="task-desc" label="Detalhes">
            <Textarea id="task-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} />
          </Field>
          <div className="space-y-2">
            <Label>Anexos</Label>
            <TaskAttachmentsField value={attachments} onChange={setAttachments} uid={actor.uid} />
          </div>
        </div>
      </details>
      <DialogFooter className="gap-2">
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>Voltar</Button>}
        <Button type="submit" disabled={pending}>{pending ? 'Salvando…' : submitLabel}</Button>
      </DialogFooter>
    </form>
  );
}
