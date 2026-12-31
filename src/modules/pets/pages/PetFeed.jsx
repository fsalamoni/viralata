/**
 * @fileoverview PetFeed — página /feed refatorada para DS_V2 + V3 (TASK-V3-FEED-1).
 *
 * @see docs/REGENCY_FEED_V3.md — documento de regência completo
 *
 * Mudanças vs V1 (PetFeed.v1.jsx, 393 linhas):
 *  - Sem cores hard-coded (emerald, hsl, etc) — só tokens do DS
 *  - Sem font-['Sora'] hard-coded — usa font do DS
 *  - Filtros sincronizados com URL (useUrlFilters)
 *  - Novos filtros: idade, sexo, castrado, vacinado
 *  - Ordenação (recentes/próximos/prioridade)
 *  - Paginação configurável (cards por página por viewport)
 *  - Espécie sempre à vista; porte, idade, sexo e cidade em "Mais filtros"
 *  - UNDO no SwipeDeck
 *  - Haptic feedback (navigator.vibrate)
 *  - Skeleton / EmptyState / ErrorState padronizados
 *  - Dark mode propaga
 *  - A11y completo
 *  - 0 uso de emerald/green/teal
 */
import React, { useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useToggleFavorite } from '../hooks/useFavorites';
import { usePetFeed, useCreateInterest, useDeleteInterest } from '../hooks/usePets';
import { haversineKm, hasKnownCoords, lookupCityCoordsByName } from '../domain/geoDistance';
import PetCard from '../components/PetCard';
import SwipeDeck from '../components/SwipeDeck';
import AdSlot from "@/components/AdSlot";
import PartnerBanner from "@/modules/partners/components/PartnerBanner";
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ErrorState';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { InputCityAutocomplete } from '@/components/ui/input-city-autocomplete';
import { useUrlFilters } from '@/core/hooks/useUrlFilters';
import { useUiPreferences, getCardsPerPageForViewport, getGridColumnsForViewport } from '@/core/hooks/useUiPreferences';
import { useViewport } from '@/core/hooks/useViewport';
import { useFeedPreferences } from '@/core/hooks/useFeedPreferences';
import Seo from '@/components/Seo';
import PageHero from '@/components/PageHero';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { usePlatformSettings } from '@/core/lib/FeatureFlagsContext';
import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/core/lib/utils';
import { applyFeedFilters, sortByNewest } from '../domain/feedFilters';

const RADIUS_OPTIONS = [
  { value: null, label: 'Sem limite' },
  { value: 10, label: '10 km' },
  { value: 25, label: '25 km' },
  { value: 50, label: '50 km' },
  { value: 100, label: '100 km' },
];

const SPECIES_FILTERS = [
  { value: 'all', label: 'Todos' },
  { value: 'dog', label: 'Cães' },
  { value: 'cat', label: 'Gatos' },
  { value: 'rabbit', label: 'Coelhos' },
];

const SIZE_FILTERS = [
  { value: 'all', label: 'Todos os portes' },
  { value: 'mini', label: 'Mini' },
  { value: 'small', label: 'Pequeno' },
  { value: 'medium', label: 'Médio' },
  { value: 'large', label: 'Grande' },
  { value: 'giant', label: 'Gigante' },
];

const AGE_FILTERS = [
  { value: 'all', label: 'Todas' },
  { value: 'puppy', label: 'Filhote' },
  { value: 'adult', label: 'Adulto' },
  { value: 'senior', label: 'Idoso' },
];

const SEX_FILTERS = [
  { value: 'all', label: 'Todos' },
  { value: 'male', label: 'Macho' },
  { value: 'female', label: 'Fêmea' },
];

const SORT_OPTIONS = [
  { value: 'recent', label: 'Mais recentes' },
  { value: 'closest', label: 'Mais próximos' },
  { value: 'priority', label: 'Prioridade' },
];

export default function PetFeed() {
  const navigate = useNavigate();
  const { userProfile, user } = useAuth();
  const { settings } = usePlatformSettings();
  const [uiPrefs] = useUiPreferences();
  const { viewport } = useViewport();
  const [feedPrefs, setFeedPrefs] = useFeedPreferences();
  const createInterest = useCreateInterest();
  const deleteInterest = useDeleteInterest();
  const toggleFavorite = useToggleFavorite();

  const firstName = (userProfile?.full_name || user?.displayName || '').split(' ')[0];

  // Filtros sincronizados com URL
  const [filters, setFilter, , resetFilters] = useUrlFilters({
    species: 'all',
    size: 'all',
    age: 'all',
    sex: 'all',
    city: '',
    radius: null,
    sort: 'priority',
    page: 1,
  });

  const {
    species, size, age, sex,
    city, radius, sort, page,
  } = filters;

  // Cards por página (responsivo + user pref)
  const perPage = getCardsPerPageForViewport(uiPrefs, viewport);
  const colsPref = getGridColumnsForViewport(uiPrefs, viewport);
  const showOwnPets = feedPrefs?.showOwnPets !== false; // default true
  // V3 (TASK-V3-FEED-1-FIX): useFeedPreferences retorna [prefs, setPrefs, status].
  // O toggle "Mostrar meus pets" atualiza via setFeedPrefs(prev => ...)
  const handleToggleShowOwnPets = useCallback((checked) => {
    setFeedPrefs((prev) => ({ ...prev, showOwnPets: checked }));
  }, [setFeedPrefs]);

  // Query
  const trimmedCity = (city || '').trim();
  const radiusActive = Boolean(radius && hasKnownCoords(trimmedCity));
  const activeFilters = [size !== 'all', age !== 'all', sex !== 'all', Boolean(trimmedCity)].filter(Boolean).length;
  // Só a espécie vai para o Firestore; o resto é filtrado aqui, sem índice novo.
  const { data: fetchedPets = [], isLoading, isError, refetch } = usePetFeed({
    species: species === 'all' ? undefined : species,
    limitCount: activeFilters > 0 ? 500 : undefined,
  });

  const { pets: visiblePets, locationFallback } = useMemo(() => applyFeedFilters(fetchedPets, {
    size: size === 'all' ? undefined : size,
    age: age === 'all' ? undefined : age,
    sex: sex === 'all' ? undefined : sex,
    cityText: trimmedCity,
    radiusKm: radius,
    hideOwnerId: showOwnPets ? null : user?.uid,
  }), [fetchedPets, size, age, sex, trimmedCity, radius, showOwnPets, user?.uid]);

  const pets = useMemo(() => {
    if (sort === 'recent') return sortByNewest(visiblePets);
    const sorted = [...visiblePets];
    if (sort === 'priority') {
      sorted.sort((a, b) => (b.priority_score || 0) - (a.priority_score || 0));
    } else if (sort === 'closest' && trimmedCity) {
      const origin = lookupCityCoordsByName(trimmedCity);
      if (origin) {
        sorted.sort((a, b) => {
          const aCoords = a.coords || lookupCityCoordsByName(a.city);
          const bCoords = b.coords || lookupCityCoordsByName(b.city);
          if (!aCoords) return 1;
          if (!bCoords) return -1;
          return haversineKm(origin, aCoords) - haversineKm(origin, bCoords);
        });
      }
    }
    return sorted;
  }, [visiblePets, trimmedCity, sort]);

  // Highlight (curadoria) — primeiras N do feed
  const priorityPets = useMemo(() => pets.slice(0, 10), [pets]);

  // Paginação do grid "Todos os pets"
  const totalItems = pets.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / perPage));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pagedPets = useMemo(() => {
    const start = (safePage - 1) * perPage;
    return pets.slice(start, start + perPage);
  }, [pets, safePage, perPage]);

  // Reset page quando filtros mudam
  useEffect(() => {
    if (page !== 1) setFilter('page', 1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [species, size, age, sex, city, radius, sort]);

  // Handlers
  function handleLike(petId) {
    if (!user) { navigate('/login', { state: { from: '/feed' } }); return; }
    const action = { label: 'Quero adotar', onClick: () => navigate(`/quero-adotar/${petId}`) };
    // Abrigo recebe pedido, com respostas e termo; curtir só guarda o pet para a pessoa.
    if (isShelterPet(petId)) {
      toggleFavorite.mutate({ petId, favorite: true }, {
        onSuccess: () => toast.success('Guardado nos seus favoritos.', { description: 'Para o abrigo saber, faça o pedido de adoção.', action }),
        onError: () => toast.error('Não foi possível guardar. Tente de novo.'),
      });
      return;
    }
    createInterest.mutate(petId, {
      onSuccess: () => toast.success('Quem cuida do pet foi avisado do seu interesse.', { action }),
      onError: () => toast.error('Não foi possível registrar o interesse.'),
    });
  }
  function isShelterPet(petId) {
    return pets.find((p) => p.id === petId)?.owner_type === 'organization';
  }
  /** Desfazer a curtida tira também o que ela gravou. */
  function handleUndo(petId, decision) {
    if (decision !== 'like' || !user) return;
    if (isShelterPet(petId)) toggleFavorite.mutate({ petId, favorite: false });
    else deleteInterest.mutate(petId);
  }
  function handleOpenDetail(petId) { navigate(`/pet/${petId}`); }

  function handleClearFilters() {
    resetFilters();
  }
  function handleExpandRadius() {
    if (radius !== 100) setFilter('radius', 100);
    else setFilter('radius', null);
  }

  // Helper text do filtro de cidade
  const cityHelperText = locationFallback
    ? `Nenhum pet em ${trimmedCity} com esses filtros. Mostrando os de outras cidades.`
    : radiusActive
    ? `Pets até ${radius} km de ${trimmedCity} (distância aproximada).`
    : radius
      ? `Não conhecemos a localização de "${trimmedCity}" para calcular distância, então aparecem só pets dessa cidade.`
      : `Mostrando pets de ${trimmedCity}.`;
  // Grid columns class
  const gridColsClass = (() => {
    if (colsPref === 1) return 'grid-cols-1';
    if (colsPref === 2) return 'grid-cols-1 sm:grid-cols-2';
    if (colsPref === 3) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
    if (colsPref === 4) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
    if (colsPref === 5) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5';
    // auto
    return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
  })();

  return (
    <div className={useArenaPageClasses('arena-page mx-auto max-w-6xl px-5 py-5 pb-12')}>
      <Seo
        title="Pets para adoção"
        description="Feed de pets disponíveis para adoção responsável perto de você."
      />
      <PageHero
        title={`Encontre seu novo melhor amigo${firstName ? `, ${firstName}` : ''}`}
        description={settings.ui_text.feed_hero_description}
      />

      {/* Espécie sempre à vista; o resto abre só para quem quer refinar. */}
      <div className="mb-5 mt-6 space-y-2.5">
        <FilterChipsRow
          field="species"
          value={species}
          onChange={(v) => setFilter('species', v)}
          options={SPECIES_FILTERS}
          ariaLabel="Filtrar por espécie"
        />
        <details className="group rounded-2xl border border-border bg-card" open={activeFilters > 0}>
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-4 py-2 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
            <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
            Mais filtros
            {activeFilters > 0 && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{activeFilters}</span>
            )}
            <ChevronDown className="ml-auto h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="space-y-3 border-t border-border p-4">
            <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative max-w-[280px] flex-1 min-w-[200px]">
              <InputCityAutocomplete
                value={city}
                onChange={(v) => setFilter('city', v)}
                userCity={userProfile?.city}
                placeholder="Filtrar por cidade"
                ariaLabel="Filtrar por cidade"
              />
            </div>
            <FilterChipsRow
              field="radius"
              value={radius ?? 'null'}
              onChange={(v) => setFilter('radius', v === 'null' ? null : Number(v))}
              options={RADIUS_OPTIONS.map((o) => ({ value: o.value === null ? 'null' : String(o.value), label: o.label }))}
              ariaLabel="Raio de busca"
            />
            </div>
            {trimmedCity && <p className="text-xs text-muted-foreground">{cityHelperText}</p>}
            <FilterChipsRow
              field="size"
              value={size}
              onChange={(v) => setFilter('size', v)}
              options={SIZE_FILTERS}
              ariaLabel="Filtrar por porte"
            />
            <FilterChipsRow
              field="age"
              value={age}
              onChange={(v) => setFilter('age', v)}
              options={AGE_FILTERS}
              ariaLabel="Filtrar por idade"
            />
            <FilterChipsRow
              field="sex"
              value={sex}
              onChange={(v) => setFilter('sex', v)}
              options={SEX_FILTERS}
              ariaLabel="Filtrar por sexo"
            />
            {user && (
              <label htmlFor="feed-own-pets" className="flex min-h-[44px] items-center justify-between gap-3 text-sm text-foreground">
                Mostrar também os pets que eu cadastrei
                <Switch id="feed-own-pets" checked={showOwnPets} onCheckedChange={handleToggleShowOwnPets} />
              </label>
            )}
            {activeFilters > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={handleClearFilters}>Limpar filtros</Button>
            )}
          </div>
        </details>
      </div>

      {/* SwipeDeck (cartas destaque) */}
      {!isLoading && !isError && (
        <SwipeDeck
          pets={priorityPets}
          onLike={handleLike}
          onUndo={handleUndo}
          onOpenDetail={handleOpenDetail}
        />
      )}

      <PartnerBanner position="feed_inline" className="my-6" />
      <AdSlot slotId="feed-between-sections" className="my-6 w-full" />

      {/* Collapsible: "Ver todos os pets disponíveis" */}
      <CollapsibleCard
        title="Todos os pets disponíveis"
        defaultOpen
        testId="all-pets-collapsible"
        badge={
          totalItems > 0 ? (
            <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
              {totalItems}
            </span>
          ) : null
        }
      >
        {/* Sort dropdown — V3 (TASK-V3-FEED-3): usa <select> HTML nativo
            pois o componente `Select` do Radix exige API diferente
            (SelectTrigger/Content/Item). O nativo é mais leve e funciona
            perfeitamente aqui. */}
        <div className="mb-4 flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            Mostrando {pagedPets.length} de {totalItems}
          </p>
          <div className="flex items-center gap-2">
            <label htmlFor="sort-select" className="text-sm font-medium text-foreground">
              Ordenar por
            </label>
            <select
              id="sort-select"
              value={sort}
              onChange={(e) => setFilter('sort', e.target.value)}
              className="h-9 min-w-[160px] rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              data-testid="sort-select"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Grid de cards */}
        {isLoading && <Skeleton.Grid count={perPage} variant="pet-card" />}

        {isError && (
          <ErrorState
            title="Não foi possível carregar os pets"
            description="Não foi possível buscar os pets. Tente novamente."
            onRetry={refetch}
            testId="feed-error-state"
          />
        )}

        {!isLoading && !isError && pagedPets.length === 0 && (
          <EmptyState
            icon={Search}
            title="Nenhum pet encontrado com esses filtros."
            description="Tente ampliar o raio, mudar a cidade ou limpar os filtros para ver todos os pets da plataforma."
            buttons={[
              { label: 'Limpar filtros', onClick: handleClearFilters, variant: 'outline', testId: 'empty-clear-filters' },
              { label: 'Ampliar raio', onClick: handleExpandRadius, testId: 'empty-expand-radius' },
            ]}
            testId="feed-grid-empty"
          />
        )}

        {!isLoading && !isError && pagedPets.length > 0 && (
          <>
            <div className={cn('grid gap-4', gridColsClass)}>
              {pagedPets.map((pet) => (
                <PetCard key={pet.id} pet={pet} />
              ))}
            </div>
            <div className="mt-6">
              <PaginationControls
                page={safePage}
                totalItems={totalItems}
                perPage={perPage}
                onPageChange={(p) => setFilter('page', p)}
              />
            </div>
          </>
        )}
      </CollapsibleCard>
    </div>
  );
}
