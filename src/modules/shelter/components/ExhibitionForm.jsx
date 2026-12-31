/** Marca ou edita uma feira. Animais, voluntários e preparativos entram depois, na página dela. */
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { toLocalInput } from '@/core/utils/time';
import { useExhibitionAction } from '@/modules/shelter/hooks/useExhibitions';
import { Field, FormDialog, run } from './operations/shared';

const FIVE_HOURS = 5 * 3_600_000;
const iso = (local) => new Date(local).toISOString();

export function ExhibitionForm({ clubId, actor, exhibition, onSaved, onClose }) {
  const save = useExhibitionAction(exhibition ? 'updateExhibition' : 'createExhibition', clubId, actor);
  const [form, setForm] = useState({
    title: exhibition?.title || '',
    address: exhibition?.venue?.address || '',
    start: toLocalInput(exhibition?.datetime_start ?? null),
    end: toLocalInput(exhibition?.datetime_end ?? null),
    description: exhibition?.description || '',
    notes: exhibition?.notes || '',
    requires_volunteers: exhibition?.requires_volunteers || false,
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  // Mudou o começo: o fim acompanha, com a mesma duração.
  const setStart = (start) => {
    const length = form.start && form.end ? new Date(form.end) - new Date(form.start) : FIVE_HOURS;
    set({ start, ...(start && { end: toLocalInput(new Date(start).getTime() + length) }) });
  };

  const submit = async () => {
    const input = {
      title: form.title.trim(),
      venue: { ...exhibition?.venue, address: form.address.trim() },
      datetime_start: iso(form.start),
      datetime_end: iso(form.end),
      description: form.description.trim(),
      notes: form.notes.trim(),
      requires_volunteers: form.requires_volunteers,
    };
    const saved = await run(save, exhibition ? [exhibition.id, input] : [input], exhibition ? 'Feira atualizada.' : 'Feira marcada. Agora escolha os animais.');
    if (!saved) return;
    onClose();
    if (!exhibition) onSaved(saved);
  };

  return (
    <FormDialog
      title={exhibition ? 'Editar feira' : 'Marcar feira'}
      description={exhibition ? 'Se a data mudar, as escalas mudam junto e quem confirmou recebe um aviso.' : 'Depois de marcar, você escolhe os animais e abre vagas para voluntários.'}
      submitLabel={exhibition ? 'Salvar' : 'Marcar feira'}
      pending={save.isPending}
      onSubmit={submit}
      onClose={onClose}
    >
      <Field id="ex-title" label="Nome da feira">
        <Input id="ex-title" required minLength={3} maxLength={200} value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ex.: Feira de adoção da Praça XV" />
      </Field>
      <Field id="ex-address" label="Onde">
        <Input id="ex-address" required minLength={3} maxLength={300} value={form.address} onChange={(e) => set({ address: e.target.value })} placeholder="Rua, número, bairro e cidade" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="ex-start" label="Começa">
          <Input id="ex-start" type="datetime-local" required value={form.start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field id="ex-end" label="Termina">
          <Input id="ex-end" type="datetime-local" required min={form.start} value={form.end} onChange={(e) => set({ end: e.target.value })} />
        </Field>
      </div>
      <Field id="ex-description" label="O que dizer ao público (opcional)">
        <Textarea id="ex-description" rows={3} maxLength={2000} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="Ex.: Leve documento com foto e comprovante de endereço." />
      </Field>
      <Field id="ex-notes" label="Observações da equipe (opcional)" hint="Só a equipe do abrigo vê.">
        <Textarea id="ex-notes" rows={2} maxLength={2000} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
        <Label htmlFor="ex-volunteers">Precisamos de voluntários nesse dia</Label>
        <Switch id="ex-volunteers" checked={form.requires_volunteers} onCheckedChange={(v) => set({ requires_volunteers: v })} />
      </div>
    </FormDialog>
  );
}
