/** Registrar a ajuda de um voluntário que não passou por uma escala. */
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  VOLUNTEER_PARTICIPATION_EVENT_TYPE_LABELS,
  VOLUNTEER_PARTICIPATION_ROLE_LABELS,
} from '@/modules/shelter/domain/operational/volunteerProfile';
import { useShelterVolunteers } from '@/modules/shelter/hooks/useVolunteerProfile';
import { useCreateParticipation } from '@/modules/shelter/hooks/useVolunteerParticipations';

const EMPTY = { volunteer_uid: '', event_type: 'shelter_visit', event_label: '', event_date: '', role: 'cuidador', notes: '' };
const SELECT = 'min-h-[2.75rem] w-full rounded-md border border-input bg-background px-3 text-sm';

const options = (labels) => Object.entries(labels).map(([value, text]) => <option key={value} value={value}>{text}</option>);

export function ParticipationForm({ shelterClubId, actor, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const create = useCreateParticipation();
  const { data: roster = [], isLoading, isError } = useShelterVolunteers(shelterClubId);
  const volunteers = roster.filter((v) => v.status === 'active');
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    try {
      await create.mutateAsync({
        input: {
          ...form,
          shelter_club_id: shelterClubId,
          volunteer_name: volunteers.find((v) => v.id === form.volunteer_uid)?.volunteer_name,
          event_label: form.event_label.trim(),
          event_date: new Date(form.event_date).toISOString(),
          notes: form.notes.trim() || undefined,
        },
        actor,
      });
      toast.success('Participação registrada.');
      onSaved?.();
    } catch (err) {
      toast.error('Não foi possível salvar.', { description: err?.message });
    }
  };

  if (isError) return <p className="text-sm text-destructive">Não foi possível carregar os voluntários. Feche e tente de novo.</p>;
  if (!isLoading && volunteers.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhum voluntário na ativa ainda. Envie o link de inscrição em “Quem ajuda”.</p>;
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <FormField label="Quem ajudou" htmlFor="part-who" required>
        <select id="part-who" required className={SELECT} value={form.volunteer_uid} onChange={set('volunteer_uid')}>
          <option value="">{isLoading ? 'Carregando…' : 'Escolha a pessoa'}</option>
          {volunteers.map((v) => <option key={v.id} value={v.id}>{v.volunteer_name}</option>)}
        </select>
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Onde" htmlFor="part-type">
          <select id="part-type" className={SELECT} value={form.event_type} onChange={set('event_type')}>{options(VOLUNTEER_PARTICIPATION_EVENT_TYPE_LABELS)}</select>
        </FormField>
        <FormField label="O que fez" htmlFor="part-role">
          <select id="part-role" className={SELECT} value={form.role} onChange={set('role')}>{options(VOLUNTEER_PARTICIPATION_ROLE_LABELS)}</select>
        </FormField>
        <FormField label="Nome da atividade" htmlFor="part-label" required>
          <Input id="part-label" required minLength={2} maxLength={200} value={form.event_label} onChange={set('event_label')} placeholder="Ex.: banho dos cães, feira da praça" />
        </FormField>
        <FormField label="Data e hora" htmlFor="part-date" required>
          <Input id="part-date" type="datetime-local" required value={form.event_date} onChange={set('event_date')} />
        </FormField>
      </div>
      <FormField label="Observações" htmlFor="part-notes">
        <Textarea id="part-notes" rows={2} maxLength={2000} value={form.notes} onChange={set('notes')} />
      </FormField>
      <Button type="submit" className="w-full sm:w-auto" disabled={create.isPending}>{create.isPending ? 'Salvando…' : 'Registrar'}</Button>
    </form>
  );
}
