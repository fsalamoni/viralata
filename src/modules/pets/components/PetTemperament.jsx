import { cn } from '@/core/lib/utils';
import { TEMPERAMENT_LABEL } from '../domain/petSummary';

/** Jeito do pet, em etiquetas. `traits` são chaves de TEMPERAMENT_LABEL. */
export function PetTemperament({ traits, className }) {
  if (!Array.isArray(traits) || traits.length === 0) return null;
  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)} aria-label="Temperamento" data-testid="pet-temperament">
      {traits.map((trait) => (
        <li key={trait} className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
          {TEMPERAMENT_LABEL[trait] || trait}
        </li>
      ))}
    </ul>
  );
}
