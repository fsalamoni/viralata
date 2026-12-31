/** Outros pets disponíveis de quem cuida deste, no fim da página do pet. */
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import PetCard from './PetCard';
import { useOtherPets } from '../hooks/usePets';

export function PetSimilar({ ownerId, excludePetId, shelter = false }) {
  const { data = [] } = useOtherPets(ownerId);
  const pets = data.filter((p) => p.id !== excludePetId && p.status === 'available').slice(0, 4);
  if (pets.length === 0) return null;

  return (
    <section aria-labelledby="pet-similar-title">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="pet-similar-title" className="text-lg font-bold text-foreground">
          {shelter ? 'Outros pets deste abrigo' : 'Outros pets de quem cuida dele'}
        </h2>
        {shelter && (
          <Link to={`/organizacoes/${ownerId}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">
            Ver o abrigo <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>
      <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
        {pets.map((p) => <li key={p.id} className="w-60 shrink-0"><PetCard pet={p} /></li>)}
      </ul>
    </section>
  );
}
