/**
 * @fileoverview Busca (`/busca`): animais, abrigos e comunidades num campo só.
 *
 * Procura nas mesmas listas públicas que as outras telas já carregam.
 */
import { useMemo } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Building2, ChevronRight, Search, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { useAvailablePets } from '@/modules/pets/hooks/usePets';
import PetCard from '@/modules/pets/components/PetCard';
import { useClubs } from '@/modules/organizations/hooks/useClubs';
import { useCommunities } from '@/modules/communities/hooks/useCommunities';
import { filterByText } from '@/modules/shelter/domain/search';

const SUGGESTIONS = ['Cachorro', 'Gato', 'Filhote', 'Idoso', 'Porte pequeno'];

const PET_WORDS = {
  species: { dog: 'cachorro cachorra cão cães', cat: 'gato gata', rabbit: 'coelho', bird: 'pássaro ave' },
  size: { mini: 'porte mini', small: 'porte pequeno', medium: 'porte médio', large: 'porte grande', giant: 'porte gigante' },
  age_group: { puppy: 'filhote', adult: 'adulto adulta', senior: 'idoso idosa' },
  sex: { male: 'macho', female: 'fêmea' },
};

const petText = (pet) => [
  pet.name, pet.title, pet.breed, pet.city, pet.state, pet.neighborhood, pet.color,
  ...Object.entries(PET_WORDS).map(([field, words]) => words[pet[field]]),
].filter(Boolean).join(' ');

const placeText = (kind) => (item) => [kind, item.name, item.city, item.state, item.neighborhood].filter(Boolean).join(' ');

function PlaceRow({ to, name, place, image, icon: Icon }) {
  return (
    <li>
      <Link
        to={to}
        className="flex min-h-[4rem] items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:border-primary/50"
      >
        {image ? (
          <img src={image} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
        ) : (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-foreground">{name}</span>
          {place && <span className="block truncate text-sm text-muted-foreground">{place}</span>}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  );
}

function Section({ title, count, children }) {
  if (!count) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-bold text-foreground">
        {title} <span className="text-sm font-normal text-muted-foreground">({count})</span>
      </h2>
      {children}
    </section>
  );
}

export default function SearchPage() {
  const pageClass = useArenaPageClasses({ size: '5xl', fallback: 'mx-auto max-w-5xl px-4 py-6' });
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? location.state?.q ?? '';
  const setQuery = (q) => setParams(q ? { q } : {}, { replace: true });

  const pets = useAvailablePets();
  const clubs = useClubs();
  const communities = useCommunities();
  const sources = [pets, clubs, communities];

  const active = query.trim().length >= 2;
  const found = useMemo(() => {
    const search = (list, toText) => (active ? filterByText(list || [], query, toText) : []);
    return {
      pets: search(pets.data, petText),
      clubs: search(clubs.data, placeText('abrigo ong')),
      communities: search(communities.data, placeText('comunidade grupo')),
    };
  }, [active, query, pets.data, clubs.data, communities.data]);

  const total = found.pets.length + found.clubs.length + found.communities.length;
  const loading = sources.some((s) => s.isLoading);
  const failed = sources.some((s) => s.isError);

  return (
    <div className={pageClass}>
      <div className="space-y-6">
        <header className="space-y-3">
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">Buscar</h1>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nome, raça, cidade, abrigo..."
              aria-label="Buscar animais, abrigos e comunidades"
              className="h-12 pl-10 text-base"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((word) => (
              <Button key={word} type="button" size="sm" variant="outline" className="min-h-[2.75rem] rounded-full" onClick={() => setQuery(word)}>
                {word}
              </Button>
            ))}
          </div>
        </header>

        <p className="sr-only" role="status">{active && !loading ? `${total} resultados` : ''}</p>

        {failed && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-sm">
            <span>Uma parte da busca não carregou. Confira sua conexão.</span>
            <Button size="sm" variant="outline" onClick={() => sources.filter((s) => s.isError).forEach((s) => s.refetch())}>
              Tentar de novo
            </Button>
          </div>
        )}

        {active && loading && <Skeleton className="h-48 w-full rounded-2xl" />}

        {active && !loading && !failed && total === 0 && (
          <EmptyState
            icon={Search}
            title={`Nada encontrado para "${query.trim()}"`}
            description="Tente uma palavra só, como a cidade ou a raça."
            action={<Button asChild><Link to="/feed">Ver todos os animais</Link></Button>}
          />
        )}

        <Section title="Animais para adoção" count={found.pets.length}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {found.pets.map((pet) => <PetCard key={pet.id} pet={pet} />)}
          </div>
        </Section>

        <Section title="Abrigos" count={found.clubs.length}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {found.clubs.map((c) => (
              <PlaceRow key={c.id} to={`/organizacoes/${c.id}`} name={c.name} image={c.logo_url} icon={Building2} place={[c.city, c.state].filter(Boolean).join(', ')} />
            ))}
          </ul>
        </Section>

        <Section title="Comunidades" count={found.communities.length}>
          <ul className="grid gap-2 sm:grid-cols-2">
            {found.communities.map((c) => (
              <PlaceRow key={c.id} to={`/comunidade/${c.id}`} name={c.name} image={c.cover_url} icon={Users} place={[c.city, c.state].filter(Boolean).join(', ')} />
            ))}
          </ul>
        </Section>
      </div>
    </div>
  );
}
