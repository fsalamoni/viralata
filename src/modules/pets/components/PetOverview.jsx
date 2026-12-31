/** Aba Resumo da gestão do pet: o que falta, o que o público lê e o que é só da equipe. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Crop, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { plural } from '@/core/utils/plural';
import { parseTimestamp } from '@/core/utils/timestamp';
import { CURRENT_LOCATION_LABELS, daysInShelter } from '@/modules/shelter/domain/core/animal';
import { petMissing } from '../domain/petSummary';
import { photoFocusPosition } from '../domain/photoFocus';
import PetNotes from './PetNotes';
import { FactGrid, PetFacts, PetPublicInfo, Section } from './PetPublicInfo';
import PhotoFocusEditor from './PhotoFocusEditor';
import { ASILOMAR_STATUS, INTAKE_TYPES } from './RescueStep';

const day = (value) => parseTimestamp(value)?.toLocaleDateString('pt-BR');
const labelIn = (options, value) => options.find((o) => o.value === value)?.label;
const join = (...parts) => parts.filter(Boolean).join(', ');

/** Dados que não aparecem na página pública. Só os preenchidos. */
function internalFacts(pet) {
  const days = daysInShelter(pet);
  return [
    ['Título interno', pet.title !== pet.name && pet.title],
    ['Raça', pet.breed],
    ['Nascimento', day(pet.birth_date)],
    ['Microchip', pet.microchip],
    ['RG do pet', pet.national_pet_id],
    ['Número de controle', pet.shelter_internal_id],
    ['Número do resgate', pet.rescue_number],
    ['Nome do resgate', pet.rescue_name],
    ['Data do resgate', day(pet.rescue_date)],
    ['Tempo no abrigo', days !== null && plural(days, 'dia')],
    ['Quem resgatou', pet.rescue_responsible_name],
    ['Local do resgate', join(pet.rescue_address, pet.rescue_city, pet.rescue_state)],
    ['Como chegou', labelIn(INTAKE_TYPES, pet.intake_type)],
    ['Avaliação de saúde', labelIn(ASILOMAR_STATUS, pet.asilomar_status)],
    ['Onde está', join(CURRENT_LOCATION_LABELS[pet.current_location], pet.current_location_notes)],
    ['Processo judicial', pet.legal_process_number],
    ['Sobre o resgate', pet.rescue_notes],
    ['Observações', pet.observations],
  ].filter(([, value]) => value).map(([label, value]) => ({ label, value }));
}

export default function PetOverview({ pet }) {
  const [focusOpen, setFocusOpen] = useState(false);
  const missing = petMissing(pet);
  const internal = internalFacts(pet);
  const photos = pet.photos || [];
  const rescuePhotos = Array.isArray(pet.rescue_photos) ? pet.rescue_photos : [];

  return (
    <div className="space-y-5">
      {missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-3xl bg-highlight/15 p-4 sm:p-5" data-testid="pet-missing">
          <p className="min-w-0 flex-[1_1_14rem] text-sm text-foreground">
            <strong>Falta completar:</strong> {missing.join(', ')}.
          </p>
          <Button asChild size="sm" variant="outline">
            <Link to={`/pets/${pet.id}/edit`}><Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" /> Completar</Link>
          </Button>
        </div>
      )}

      {photos.length > 0 && (
        <Section title="Fotos">
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {photos.map((url) => (
              <li key={url} className="shrink-0">
                <img src={url} alt="" loading="lazy" className="h-24 w-24 rounded-2xl object-cover" style={{ objectPosition: photoFocusPosition(pet.photo_focus, url) }} />
              </li>
            ))}
          </ul>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => setFocusOpen(true)}>
            <Crop className="mr-1.5 h-4 w-4" aria-hidden="true" /> Ajustar enquadramento
          </Button>
          <PhotoFocusEditor open={focusOpen} onOpenChange={setFocusOpen} pet={pet} />
        </Section>
      )}

      <PetFacts pet={pet} />
      <PetPublicInfo pet={pet} />

      {(internal.length > 0 || rescuePhotos.length > 0) && (
        <Section title="Só a equipe vê">
          <FactGrid items={internal} />
          {rescuePhotos.length > 0 && (
            <ul className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="Fotos do resgate">
              {rescuePhotos.map((p) => (
                <li key={p.url} className="shrink-0">
                  <a href={p.url} target="_blank" rel="noreferrer" aria-label="Abrir foto do resgate">
                    <img src={p.thumb_url || p.url} alt="" loading="lazy" className="h-24 w-24 rounded-2xl object-cover" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      <Section title="Anotações">
        <PetNotes petId={pet.id} />
      </Section>
    </div>
  );
}
