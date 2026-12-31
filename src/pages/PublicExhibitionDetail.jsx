/** Página pública de uma feira de adoção (/vitrines/:id): quando, onde, quem organiza e os animais do abrigo. */
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, CalendarDays, CalendarX, ChevronRight, MapPin, PawPrint } from 'lucide-react';
import ErrorState from '@/components/ErrorState';
import EventActions from '@/components/EventActions';
import Seo from '@/components/Seo';
import SocialShare from '@/components/SocialShare';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { plural } from '@/core/utils/plural';
import { eventWhen } from '@/core/utils/time';
import PetCard from '@/modules/pets/components/PetCard';
import { isAdoptable } from '@/modules/pets/domain/petSummary';
import { usePetsById } from '@/modules/pets/hooks/useFavorites';
import { useOtherPets } from '@/modules/pets/hooks/usePets';
import { VolunteerCtaCard } from '@/modules/shelter/components/VolunteerCtaCard';
import { exhibitionPhase } from '@/modules/shelter/domain/operational/exhibition';
import { usePublicExhibition } from '@/modules/shelter/hooks/usePublicExhibitions';

function PetList({ title, hint, clubId, pets }) {
  if (!pets.length) return null;
  return (
    <section className="space-y-3" aria-labelledby="fair-pets">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="fair-pets" className="text-lg font-bold text-foreground">{title}</h2>
          {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
        </div>
        <Link to={`/organizacoes/${clubId}`} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">
          Ver todos <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {pets.map((p) => <li key={p.id}><PetCard pet={p} showFavorite={false} /></li>)}
      </ul>
    </section>
  );
}

function ShelterPets({ clubId, hint }) {
  const { data = [] } = useOtherPets(clubId);
  return <PetList title="Animais do abrigo para adoção" hint={hint} clubId={clubId} pets={data.filter(isAdoptable).slice(0, 6)} />;
}

/** Os animais escolhidos para a feira. Sem lista, ou com todos já adotados, mostra os do abrigo. */
function FairPets({ clubId, ids, hint }) {
  const { petOf, isLoading } = usePetsById(ids.slice(0, 24));
  const pets = ids.map(petOf).filter((p) => p && isAdoptable(p));
  if (isLoading) return null;
  if (!pets.length) return <ShelterPets clubId={clubId} hint={hint} />;
  return <PetList title="Quem vai estar na feira" clubId={clubId} pets={pets} />;
}

export default function PublicExhibitionDetail() {
  const { id } = useParams();
  const page = useArenaPageClasses('arena-page mx-auto max-w-4xl space-y-6 px-4 py-6 pb-24 sm:px-6');
  const { data: fair, isLoading, isError, refetch } = usePublicExhibition(id);

  if (isLoading) return <div className={page}><Skeleton className="h-10 w-32" /><Skeleton className="h-72 rounded-2xl" /></div>;
  if (isError || !fair) {
    return (
      <div className={page}>
        {isError
          ? <ErrorState title="Não deu para abrir a feira" description="Confira a internet e tente de novo." onRetry={refetch} />
          : (
            <EmptyState
              icon={CalendarX} title="Feira não encontrada" description="Ela pode ter sido cancelada."
              action={<Button asChild><Link to="/eventos">Ver a agenda</Link></Button>}
            />
          )}
      </div>
    );
  }

  const phase = exhibitionPhase(fair);
  const isPast = phase === 'completed' || phase === 'to_close';
  const when = eventWhen(fair.datetime_start, fair.datetime_end);
  const shelter = fair.shelter_name || 'o abrigo';
  const animals = (fair.internal_pets_count || 0) + (fair.external_pets_count || 0);

  return (
    <div className={page}>
      <Seo title={fair.title} description={`${when}, ${fair.location || ''}. Organizada por ${shelter}.`} image={fair.cover_url || fair.shelter_logo_url} />
      <Button asChild variant="ghost" size="sm">
        <Link to="/eventos"><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Eventos</Link>
      </Button>

      <section className="arena-section-card overflow-hidden rounded-2xl">
        {fair.cover_url && <img src={fair.cover_url} alt="" className="h-48 w-full object-cover sm:h-64" />}
        <div className="space-y-4 p-5 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Feira de adoção</Badge>
            {phase === 'now' && <Badge variant="success">Acontecendo agora</Badge>}
            {isPast && <Badge variant="outline">Já aconteceu</Badge>}
          </div>
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">{fair.title}</h1>
          <div className="space-y-2 text-foreground">
            <p className="flex items-start gap-2">
              <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <span className="block first-letter:uppercase">{when}</span>
            </p>
            {fair.location && (
              <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" /> {fair.location}</p>
            )}
            <p className="flex items-start gap-2">
              <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <Link to={`/organizacoes/${fair.shelter_club_id}`} className="underline underline-offset-2 hover:text-primary">
                {fair.shelter_name || 'Ver o abrigo'}{fair.shelter_city ? `, ${fair.shelter_city}` : ''}
              </Link>
            </p>
            {animals > 0 && !isPast && (
              <p className="flex items-start gap-2">
                <PawPrint className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" /> {plural(animals, 'animal', 'animais')} esperando por um lar
              </p>
            )}
          </div>
          {fair.description && <p className="whitespace-pre-wrap leading-relaxed text-muted-foreground">{fair.description}</p>}
          {isPast ? (
            <Button asChild><Link to="/eventos">Ver as próximas feiras</Link></Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <EventActions id={fair.id} title={fair.title} description={fair.description} location={fair.location} start={fair.datetime_start} end={fair.datetime_end} />
              <SocialShare path={`/vitrines/${fair.id}`} title={fair.title} text={`${fair.title}: ${when}. ${fair.location || ''}`.trim()} />
            </div>
          )}
        </div>
      </section>

      {!isPast && fair.requires_volunteers && <VolunteerCtaCard clubId={fair.shelter_club_id} clubName={fair.shelter_name} />}
      <FairPets clubId={fair.shelter_club_id} ids={(!isPast && fair.pet_ids) || []} hint={!isPast && `Confirme com ${shelter} quais vão à feira.`} />
    </div>
  );
}
