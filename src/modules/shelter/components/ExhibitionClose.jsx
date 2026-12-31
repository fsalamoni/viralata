/** Encerra a feira num passo só: para onde foi cada animal. Também corrige depois. */
import { useState } from 'react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { POST_EVENT_DESTINATION_LABELS } from '@/modules/shelter/domain/operational/exhibition';
import { useExhibitionAction } from '@/modules/shelter/hooks/useExhibitions';
import { PetPhoto, useExhibitionAnimals } from './ExhibitionPets';
import { Choice, FormDialog, run } from './operations/shared';

const OPTIONS = Object.entries(POST_EVENT_DESTINATION_LABELS);
const NOTE = {
  adopted: 'Nome e contato de quem adotou',
  transferred: 'Para qual lar ou abrigo foi',
  died: 'O que aconteceu',
};

export function ExhibitionClose({ clubId, exhibition, actor, logs, onClose }) {
  const close = useExhibitionAction('closeExhibition', clubId, actor);
  const { animals } = useExhibitionAnimals(clubId, exhibition);
  const [form, setForm] = useState(() => Object.fromEntries(logs.map((l) => [l.pet_id, { destination: l.destination, notes: l.notes || '' }])));
  const answer = (id) => form[id] || { destination: 'returned_to_shelter', notes: '' };
  const set = (id, patch) => setForm((f) => ({ ...f, [id]: { ...answer(id), ...patch } }));
  const done = exhibition.status === 'completed';

  const submit = async () => {
    const failed = await run(close, [exhibition.id, animals.map(({ pet_id, pet_origin }) => ({
      pet_id, pet_origin, destination: answer(pet_id).destination, notes: answer(pet_id).notes.trim() || undefined,
    }))], done ? 'Destinos corrigidos.' : 'Feira encerrada.');
    if (!failed) return;
    if (failed.length) {
      const names = animals.filter((a) => failed.includes(a.pet_id)).map((a) => a.name).join(', ');
      toast.warning(`Não deu para atualizar a situação de ${names}. Abra a ficha e mude por lá.`);
    }
    onClose();
  };

  return (
    <FormDialog
      title={done ? 'Corrigir destinos' : 'Encerrar feira'}
      description={animals.length
        ? 'Para onde foi cada animal? Quem foi adotado sai da lista de adoção.'
        : 'Nenhum animal foi incluído nesta feira. Depois de encerrar, ela não pode mais ser editada.'}
      submitLabel={done ? 'Salvar' : 'Encerrar feira'}
      pending={close.isPending}
      onSubmit={submit}
      onClose={onClose}
    >
      <ul className="space-y-4">
        {animals.map((a) => {
          const { destination, notes } = answer(a.pet_id);
          return (
            <li key={a.pet_id} className="flex gap-3">
              <PetPhoto pet={a.pet} className="h-14 w-14 shrink-0" />
              <div className="min-w-0 flex-1 space-y-2">
                <label htmlFor={`dest-${a.pet_id}`} className="block truncate text-sm font-semibold text-foreground">{a.name}</label>
                <Choice id={`dest-${a.pet_id}`} value={destination} onChange={(v) => set(a.pet_id, { destination: v })} options={OPTIONS} />
                {NOTE[destination] && (
                  <Input
                    aria-label={`${NOTE[destination]}: ${a.name}`} placeholder={`${NOTE[destination]} (opcional)`} maxLength={500}
                    value={notes} onChange={(e) => set(a.pet_id, { notes: e.target.value })}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </FormDialog>
  );
}
