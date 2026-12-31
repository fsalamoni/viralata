import { normalizePlaceText } from '@/modules/pets/domain/geoDistance';

/** Ordem da lista: a cidade da pessoa (já normalizada), os destaques, o resto por nome. */
export function sortForVisitor(clubs, homeCity) {
  const rank = (club) => (homeCity && normalizePlaceText(club.city) === homeCity ? 2 : 0) + (club.featured ? 1 : 0);
  return [...clubs].sort((a, b) => rank(b) - rank(a) || String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'));
}
