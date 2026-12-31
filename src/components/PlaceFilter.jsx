/** Filtro de lugar das listas: escreve a cidade e, se quiser, escolhe até quantos quilômetros dela. */
import { useState } from 'react';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { InputCityAutocomplete } from '@/components/ui/input-city-autocomplete';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { filterByRadius, hasKnownCoords, lookupCityCoordsByName, normalizePlaceText } from '@/modules/pets/domain/geoDistance';

const DISTANCES = [{ value: '', label: 'Só na cidade' }, ...[25, 50, 100].map((km) => ({ value: km, label: `Até ${km} km` }))];

/** `place.apply(lista)` devolve só o que tem `city` dentro do filtro. */
export function usePlaceFilter() {
  const [city, setCity] = useState('');
  const [radius, setRadius] = useState('');
  const known = hasKnownCoords(city.trim());
  const term = normalizePlaceText(city);
  const apply = (items) => {
    if (!term) return items;
    if (known && radius) return filterByRadius(items, lookupCityCoordsByName(city.trim()), Number(radius), city.trim());
    return items.filter((item) => normalizePlaceText(item.city).includes(term));
  };
  return { city, setCity, radius, setRadius, known, apply };
}

export default function PlaceFilter({ place }) {
  const { userProfile } = useAuth();
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <InputCityAutocomplete value={place.city} onChange={place.setCity} userCity={userProfile?.city} className="sm:max-w-xs" />
      {place.known && <FilterChipsRow field="distancia" value={place.radius} onChange={place.setRadius} options={DISTANCES} ariaLabel="Distância" className="pb-0" />}
    </div>
  );
}
