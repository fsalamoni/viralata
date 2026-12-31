/** Animais de uma feira: os do abrigo, escolhidos pela foto, e os de fora, pelo nome. */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, PawPrint, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { cn } from '@/core/lib/utils';
import { plural } from '@/core/utils/plural';
import { useMyPets } from '@/modules/pets/hooks/usePets';
import { SPECIES_LABEL, isAdoptable, petDisplayName, petPhotoUrl } from '@/modules/pets/domain/petSummary';
import { POST_EVENT_DESTINATION_LABELS, totalExhibitionAnimals } from '@/modules/shelter/domain/operational/exhibition';
import { normalizeText } from '@/modules/shelter/domain/search';
import { useExhibitionAction } from '@/modules/shelter/hooks/useExhibitions';
import { Choice, Field, FormDialog, QueryState, Section, run } from './operations/shared';

export function PetPhoto({ pet, className }) {
  const url = petPhotoUrl(pet);
  return (
    <span className={cn('flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-secondary text-muted-foreground', className)}>
      {url ? <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <PawPrint className="h-6 w-6" aria-hidden="true" />}
    </span>
  );
}

/** Animais da feira com nome e foto: `[{ pet_id, pet_origin, name, pet }]`. */
export function useExhibitionAnimals(clubId, exhibition) {
  const query = useMyPets(clubId);
  const animals = useMemo(() => {
    const byId = new Map((query.data || []).map((p) => [p.id, p]));
    return [
      ...(exhibition.pet_ids || []).map((id) => ({
        pet_id: id, pet_origin: 'internal', pet: byId.get(id), name: byId.has(id) ? petDisplayName(byId.get(id), 'Sem nome') : 'Pet que saiu do abrigo',
      })),
      ...(exhibition.external_pets || []).map((p) => ({ pet_id: p.pet_id, pet_origin: 'external', name: p.name, from: p.owner_shelter_name || 'De fora do abrigo' })),
    ];
  }, [query.data, exhibition.pet_ids, exhibition.external_pets]);
  return { query, animals };
}

function PetPicker({ clubId, exhibition, actor, pets, onClose }) {
  const save = useExhibitionAction('setExhibitionPets', clubId, actor);
  const [selected, setSelected] = useState(() => new Set(exhibition.pet_ids));
  const [search, setSearch] = useState('');
  // Quem já está na feira continua na lista, mesmo que tenha mudado de situação.
  const options = useMemo(() => pets
    .filter((p) => isAdoptable(p) || exhibition.pet_ids?.includes(p.id))
    .sort((a, b) => petDisplayName(a).localeCompare(petDisplayName(b), 'pt-BR')), [pets, exhibition.pet_ids]);
  const shown = options.filter((p) => normalizeText(petDisplayName(p)).includes(normalizeText(search)));
  const allShown = shown.length > 0 && shown.every((p) => selected.has(p.id));
  const toggle = (ids, on) => setSelected((prev) => {
    const next = new Set(prev);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    return next;
  });

  return (
    <Dialog open onOpenChange={(v) => !v && !save.isPending && onClose()}>
      <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col">
        <DialogHeader>
          <DialogTitle>Quem vai à feira?</DialogTitle>
          <DialogDescription>Toque nos animais que vão. Só aparecem os que estão para adoção.</DialogDescription>
        </DialogHeader>
        {options.length === 0 ? (
          <EmptyState icon={PawPrint} title="Nenhum animal para adoção" description="Cadastre um pet ou mude a situação dele para disponível." />
        ) : (
          <>
            <div className="flex items-center gap-2">
              <Input type="search" aria-label="Procurar pelo nome" placeholder="Procurar pelo nome" value={search} onChange={(e) => setSearch(e.target.value)} />
              <Button type="button" variant="outline" disabled={!shown.length} onClick={() => toggle(shown.map((p) => p.id), !allShown)}>
                {allShown ? 'Desmarcar todos' : 'Marcar todos'}
              </Button>
            </div>
            <ul className="grid min-h-0 flex-1 grid-cols-3 gap-3 overflow-y-auto p-1 sm:grid-cols-5">
              {shown.map((p) => {
                const on = selected.has(p.id);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle([p.id], !on)}
                      className={cn('relative w-full space-y-1 rounded-2xl p-1 text-center ring-2 transition', on ? 'bg-primary/10 ring-primary' : 'ring-transparent hover:ring-border')}
                    >
                      <PetPhoto pet={p} />
                      <span className="block truncate text-sm font-medium text-foreground">{petDisplayName(p, 'Sem nome')}</span>
                      {on && (
                        <span className="absolute right-2 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
              {shown.length === 0 && <li className="col-span-full py-6 text-center text-sm text-muted-foreground">Ninguém com esse nome.</li>}
            </ul>
          </>
        )}
        <DialogFooter>
          <Button
            disabled={save.isPending || options.length === 0}
            onClick={async () => { if (await run(save, [exhibition.id, [...selected]], 'Animais da feira salvos.')) onClose(); }}
          >
            {save.isPending ? 'Salvando…' : `Salvar (${plural(selected.size, 'animal', 'animais')})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const SPECIES = [['dog', SPECIES_LABEL.dog], ['cat', SPECIES_LABEL.cat], ['bird', SPECIES_LABEL.bird], ['other', 'Outro']];

function OutsidePetForm({ clubId, exhibition, actor, onClose }) {
  const add = useExhibitionAction('addExternalPet', clubId, actor);
  const [form, setForm] = useState({ name: '', species: 'dog', owner_shelter_name: '' });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  return (
    <FormDialog
      title="Animal de fora" description="De um abrigo parceiro ou de alguém que vai levar um animal à feira." submitLabel="Incluir"
      pending={add.isPending} onClose={onClose}
      onSubmit={async () => {
        const input = { name: form.name.trim(), species: form.species, owner_shelter_name: form.owner_shelter_name.trim() || undefined };
        if (await run(add, [exhibition.id, input], `${input.name} vai à feira.`)) onClose();
      }}
    >
      <Field id="out-name" label="Nome do animal">
        <Input id="out-name" required maxLength={120} value={form.name} onChange={(e) => set({ name: e.target.value })} />
      </Field>
      <Field id="out-species" label="Espécie">
        <Choice id="out-species" value={form.species} onChange={(species) => set({ species })} options={SPECIES} />
      </Field>
      <Field id="out-from" label="De qual abrigo ou pessoa (opcional)">
        <Input id="out-from" maxLength={200} value={form.owner_shelter_name} onChange={(e) => set({ owner_shelter_name: e.target.value })} />
      </Field>
    </FormDialog>
  );
}

export function ExhibitionPets({ clubId, exhibition, actor, logs = [], editable }) {
  const [dialog, setDialog] = useState(null);
  const { query, animals } = useExhibitionAnimals(clubId, exhibition);
  const setPets = useExhibitionAction('setExhibitionPets', clubId, actor);
  const removeOutside = useExhibitionAction('removeExternalPet', clubId, actor);
  const destination = new Map(logs.map((l) => [l.pet_id, POST_EVENT_DESTINATION_LABELS[l.destination]]));
  const total = totalExhibitionAnimals(exhibition);

  const remove = async (a) => {
    if (!(await confirmDialog({ title: `Tirar ${a.name} da feira?`, confirmLabel: 'Tirar' }))) return;
    if (a.pet_origin === 'external') await run(removeOutside, [exhibition.id, a.pet_id]);
    else await run(setPets, [exhibition.id, exhibition.pet_ids.filter((id) => id !== a.pet_id)]);
  };

  return (
    <Section
      title={total ? `Animais (${total})` : 'Animais'}
      action={editable && total > 0 && <Button size="sm" onClick={() => setDialog('pick')}>Escolher animais</Button>}
    >
      <QueryState queries={[query]} what="os animais">
        {() => (total === 0 ? (
          <EmptyState
            icon={PawPrint}
            title="Nenhum animal escolhido"
            description={editable ? 'Escolha pela foto quem vai à feira.' : 'Esta feira não teve animais registrados.'}
            action={editable && <Button onClick={() => setDialog('pick')}>Escolher animais</Button>}
          />
        ) : (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6">
            {animals.map((a) => (
              <li key={a.pet_id} className="relative min-w-0 space-y-1 text-center">
                {a.pet ? (
                  <Link to={`/pets/${a.pet_id}`} className="block space-y-1 rounded-xl hover:opacity-90">
                    <PetPhoto pet={a.pet} />
                    <span className="block truncate text-sm font-medium text-foreground">{a.name}</span>
                  </Link>
                ) : (
                  <>
                    <PetPhoto />
                    <span className="block truncate text-sm font-medium text-foreground">{a.name}</span>
                    {a.from && <span className="block truncate text-xs text-muted-foreground">{a.from}</span>}
                  </>
                )}
                {destination.has(a.pet_id) && <span className="block text-xs text-muted-foreground">{destination.get(a.pet_id)}</span>}
                {editable && (
                  <Button
                    size="icon" variant="secondary" className="absolute right-1 top-0 h-8 w-8 rounded-full shadow"
                    aria-label={`Tirar ${a.name} da feira`} onClick={() => remove(a)}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ))}
      </QueryState>
      {editable && (
        <Button variant="ghost" size="sm" className="mt-4" onClick={() => setDialog('outside')}>
          <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Incluir animal de fora do abrigo
        </Button>
      )}
      {dialog === 'pick' && query.data && <PetPicker clubId={clubId} exhibition={exhibition} actor={actor} pets={query.data} onClose={() => setDialog(null)} />}
      {dialog === 'outside' && <OutsidePetForm clubId={clubId} exhibition={exhibition} actor={actor} onClose={() => setDialog(null)} />}
    </Section>
  );
}
