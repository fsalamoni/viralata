/** Textos curtos sobre um pet, reaproveitados em listas, pedidos e conversas. */

const SPECIES_LABEL = { dog: 'Cachorro', cat: 'Gato', rabbit: 'Coelho', bird: 'Pássaro' };
const AGE_LABEL = { puppy: 'Filhote', adult: 'Adulto', senior: 'Idoso' };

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
