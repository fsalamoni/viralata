/** Pets que a pessoa cadastrou. Tocar abre a gestão; excluir fica lá dentro. */
import { Link } from 'react-router-dom';
import { ChevronRight, PawPrint, PlusCircle } from 'lucide-react';
import PageHero from '@/components/PageHero';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { cn } from '@/core/lib/utils';
import { plural } from '@/core/utils/plural';
import { STATUS_LABEL, STATUS_TONE, petDisplayName, petPhotoUrl, waitingInterests } from '../domain/petSummary';
import { photoFocusPosition } from '../domain/photoFocus';
import { useInterestsByPet, useMyPets } from '../hooks/usePets';

function PetRow({ pet }) {
  const { data: interests = [] } = useInterestsByPet(pet.id);
  const waiting = waitingInterests(pet, interests);
  const status = STATUS_LABEL[pet.status] ? pet.status : 'available';
  const photo = petPhotoUrl(pet);

  return (
    <li>
      <Link
        to={waiting > 0 ? `/pets/${pet.id}?tab=interests` : `/pets/${pet.id}`}
        className="flex items-center gap-3.5 rounded-[calc(20px*var(--round))] border border-border bg-card p-3.5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-secondary text-muted-foreground">
          {photo
            ? <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: photoFocusPosition(pet.photo_focus, photo) }} />
            : <PawPrint className="h-6 w-6" aria-hidden="true" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-bold text-foreground">{petDisplayName(pet, 'Sem nome')}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_TONE[status])}>{STATUS_LABEL[status]}</span>
            {waiting > 0
              ? <span className="font-semibold text-primary">{plural(waiting, 'pessoa')} esperando resposta</span>
              : interests.length > 0 && plural(interests.length, 'interessado')}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  );
}

export default function MyPets() {
  const { user } = useAuth();
  const { data: pets = [], isLoading, isError, refetch } = useMyPets(user?.uid);

  return (
    <div className={useArenaPageClasses('arena-page mx-auto max-w-3xl space-y-6 px-5 pb-16 pt-5.5')}>
      <PageHero
        eyebrow="Pets"
        title="Meus pets"
        description={
          <>
            Pets que você cadastrou.{' '}
            <Link to="/meu-painel" className="font-semibold underline underline-offset-4">Ver os que você quer adotar</Link>
          </>
        }
        actions={
          <Button asChild>
            <Link to="/pets/new"><PlusCircle className="mr-2 h-4 w-4" aria-hidden="true" /> Novo pet</Link>
          </Button>
        }
      />
      {isLoading ? (
        <div className="space-y-3.5">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[92px] rounded-[calc(20px*var(--round))]" />)}</div>
      ) : isError ? (
        <ErrorState title="Não foi possível carregar seus pets" description="Eles continuam salvos. Confira a internet e tente de novo." onRetry={refetch} />
      ) : pets.length === 0 ? (
        <EmptyState
          icon={PawPrint}
          title="Você ainda não cadastrou nenhum pet"
          description="O cadastro leva menos de 2 minutos e o pet já aparece para quem procura."
          action={<Button asChild><Link to="/pets/new">Cadastrar pet</Link></Button>}
        />
      ) : (
        <ul className="space-y-3.5">{pets.map((pet) => <PetRow key={pet.id} pet={pet} />)}</ul>
      )}
    </div>
  );
}
