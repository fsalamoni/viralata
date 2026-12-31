/** Marca ou edita um evento da comunidade. */
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { parseTimestamp } from '@/core/utils/timestamp';
import { toLocalInput } from '@/core/utils/time';
import { Field, FormDialog, run } from '@/modules/shelter/components/operations/shared';
import { useSaveCommunityEvent } from '../hooks/useCommunities';

export function CommunityEventForm({ communityId, event, onSaved, onClose }) {
  const save = useSaveCommunityEvent(communityId);
  const [form, setForm] = useState({
    title: event?.title || '',
    starts_at: toLocalInput(parseTimestamp(event?.starts_at)),
    location: event?.location || '',
    description: event?.description || '',
  });
  const field = (key) => ({ id: `cev-${key}`, value: form[key], onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) });

  const submit = async () => {
    const saved = await run(save, { ...form, id: event?.id, starts_at: new Date(form.starts_at).toISOString() }, event ? 'Evento atualizado.' : 'Evento marcado.');
    if (!saved) return;
    onClose();
    onSaved?.(saved);
  };

  return (
    <FormDialog
      title={event ? 'Editar evento' : 'Marcar evento'}
      description={event ? undefined : 'Ele aparece na comunidade e na agenda pública, e as pessoas confirmam a presença.'}
      submitLabel={event ? 'Salvar' : 'Marcar evento'}
      pending={save.isPending}
      onSubmit={submit}
      onClose={onClose}
    >
      <Field id="cev-title" label="Nome do evento">
        <Input required minLength={3} maxLength={200} placeholder="Ex.: Passeio com os cães no parque" {...field('title')} />
      </Field>
      <Field id="cev-starts_at" label="Quando">
        <Input type="datetime-local" required {...field('starts_at')} />
      </Field>
      <Field id="cev-location" label="Onde (opcional)">
        <Input maxLength={500} placeholder="Endereço ou link da chamada" {...field('location')} />
      </Field>
      <Field id="cev-description" label="Descrição (opcional)">
        <Textarea rows={3} maxLength={4000} {...field('description')} />
      </Field>
    </FormDialog>
  );
}
