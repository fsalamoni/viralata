/** Textos sobre um pet, reaproveitados na página dele, em listas, pedidos e conversas. */
import { plural } from '@/core/utils/plural';

export const SPECIES_LABEL = { dog: 'Cachorro', cat: 'Gato', rabbit: 'Coelho', bird: 'Pássaro' };
export const SIZE_LABEL = { mini: 'Mini', small: 'Pequeno', medium: 'Médio', large: 'Grande', giant: 'Gigante' };
export const AGE_LABEL = { puppy: 'Filhote', adult: 'Adulto', senior: 'Idoso' };
export const GENDER_LABEL = { male: 'Macho', female: 'Fêmea' };
export const ENERGY_LABEL = { low: 'Tranquilo', medium: 'Moderado', high: 'Agitado' };
export const TEMPERAMENT_LABEL = {
  affectionate: 'Carinhoso', gentle: 'Dócil', playful: 'Brincalhão', sociable: 'Sociável', calm: 'Calmo',
  loyal: 'Companheiro', shy: 'Tímido', independent: 'Independente',
};
export const STATUS_LABEL = { available: 'Disponível', in_process: 'Em processo', adopted: 'Adotado', unavailable: 'Indisponível' };
export const STATUS_TONE = {
  available: 'bg-accent/15 text-accent dark:text-accent-foreground',
  in_process: 'bg-highlight/25 text-highlight-foreground dark:text-highlight',
  adopted: 'bg-primary/10 text-primary',
  unavailable: 'bg-muted text-muted-foreground',
};

/** Número permanente do pet (#000123). Cadastro antigo, sem número, mostra o código ou o começo do id. */
export function petNumber(pet) {
  return pet?.pet_seq > 0 ? `#${String(pet.pet_seq).padStart(6, '0')}` : pet?.pet_code || `#${String(pet?.id || '').slice(0, 6)}`;
}

export function petDisplayName(pet, fallback = 'este pet') {
  return pet?.name || pet?.title || fallback;
}

/** "Cachorro · SRD · Adulto · Porto Alegre", só com o que foi informado. */
export function petSummaryLine(pet) {
  return [SPECIES_LABEL[pet?.species], pet?.breed, AGE_LABEL[pet?.age_group], pet?.city]
    .filter(Boolean)
    .join(' · ');
}

export function petPhotoUrl(pet) {
  const first = Array.isArray(pet?.photos) ? pet.photos[0] : null;
  return first?.url || first || pet?.photo_url || null;
}

/** Fotos do anúncio e as do resgate que o abrigo marcou como públicas. */
export function petPublicPhotos(pet) {
  const rescue = Array.isArray(pet?.rescue_photos) ? pet.rescue_photos : [];
  return [
    ...(pet?.photos?.length ? pet.photos : [pet?.photo_url]),
    ...rescue.filter((p) => p?.visibility === 'public').map((p) => p.url),
  ].filter(Boolean);
}

/** Dá para pedir a adoção? Pedido em análise não fecha a porta para outro. */
export function isAdoptable(pet) {
  return ['available', 'in_process'].includes(pet?.status || 'available');
}

export function petFacts(pet) {
  const years = Number(pet.apparent_age_years);
  return [
    ['Espécie', SPECIES_LABEL[pet.species]],
    ['Idade', years > 0 ? `Cerca de ${plural(years, 'ano')}` : AGE_LABEL[pet.age_group]],
    ['Sexo', GENDER_LABEL[pet.gender]],
    ['Porte', SIZE_LABEL[pet.size]],
    ['Energia', ENERGY_LABEL[pet.energy_level]],
  ].filter(([, value]) => value).map(([label, value]) => ({ label, value }));
}

/** Cuidados já feitos. O que não foi marcado aparece como não informado, nunca como "não". */
export function petCare(pet) {
  const vaccine = {
    yes: { kind: 'yes', text: 'Vacinação em dia' },
    partial: { kind: 'yes', text: 'Vacinação começada, faltam doses' },
    no: { kind: 'no', text: 'Ainda não vacinado' },
  }[pet.vaccinated] || { kind: 'unknown', text: 'Vacinação não informada' };
  return [
    vaccine,
    pet.neutered ? { kind: 'yes', text: 'Castrado' } : { kind: 'unknown', text: 'Castração não informada' },
    pet.dewormed ? { kind: 'yes', text: 'Vermifugado' } : { kind: 'unknown', text: 'Vermifugação não informada' },
  ];
}

/** O que a casa precisa ter e com quem o pet convive. Só o que o responsável respondeu. */
export function petHomeNeeds(pet) {
  const company = [['good_with_kids', 'crianças'], ['good_with_dogs', 'outros cães'], ['good_with_cats', 'gatos']];
  return [
    pet.needs_yard && { kind: 'need', text: 'Precisa de pátio ou quintal' },
    pet.needs_screened_apt && { kind: 'need', text: 'Em apartamento, precisa de tela nas janelas' },
    ...company.map(([field, who]) => typeof pet[field] === 'boolean' && {
      kind: pet[field] ? 'yes' : 'no', text: pet[field] ? `Convive bem com ${who}` : `Não convive bem com ${who}`,
    }),
  ].filter(Boolean);
}

/** O que falta no cadastro para a família conhecer o pet. */
export function petMissing(pet) {
  return [
    ['fotos', pet.photos?.length],
    ['história', pet.description],
    ['temperamento', pet.temperament?.length],
    ['idade', pet.age_group || pet.apparent_age_years],
    ['sexo', pet.gender],
    ['porte', pet.size],
    ['vacinação', pet.vaccinated && pet.vaccinated !== 'unknown'],
    ['cidade', pet.city],
  ].filter(([, value]) => !value).map(([label]) => label);
}

/** Interessados ainda sem resposta. Quem adotou e o próprio responsável não contam. */
export function waitingInterests(pet, interests = []) {
  return interests.filter((i) => i.status === 'pending' && ![pet.adopted_by, pet.owner_id].includes(i.user_id)).length;
}
