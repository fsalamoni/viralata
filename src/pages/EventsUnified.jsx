/**
 * Agenda (/eventos): feiras de adoção, eventos das comunidades e, para quem é da
 * equipe, os do abrigo. Só o que ainda vai acontecer, do mais próximo ao mais
 * distante. `?tipo=` e `?cidade=` guardam o filtro no endereço.
 */
import { useSearchParams } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import ErrorState from '@/components/ErrorState';
import EventCard from '@/components/EventCard';
import Seo from '@/components/Seo';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChipsRow } from '@/components/ui/filter-chips-row';
import { Skeleton } from '@/components/ui/skeleton';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { parseTimestamp } from '@/core/utils/timestamp';
import { useUpcomingCommunityEvents } from '@/modules/communities/hooks/useCommunities';
import { useAvailableEvents, useMyClubs } from '@/modules/organizations/hooks/useClubs';
import { useUpcomingPublicExhibitions } from '@/modules/shelter/hooks/usePublicExhibitions';
import { useSiteText } from '@/core/lib/appearanceStore';

const TYPES = [
  { value: 'feiras', label: 'Feiras de adoção', kind: 'Feira de adoção' },
  { value: 'comunidades', label: 'Comunidades', kind: 'Evento de comunidade' },
  { value: 'equipe', label: 'Equipe do abrigo', kind: 'Equipe do abrigo' },
];
const KIND = Object.fromEntries(TYPES.map((t) => [t.value, t.kind]));
const NONE = [];

const DAY = 86_400_000;
const PERIODS = [['Hoje', 1], ['Nos próximos 7 dias', 8], ['Mais para a frente', Infinity]];

function toRows({ fairs, community, team, clubs, today }) {
  return [
    ...fairs.map((e) => ({
      id: e.id, type: 'feiras', to: `/vitrines/${e.id}`, title: e.title, start: e.datetime_start, end: e.datetime_end,
      place: e.location, by: e.shelter_name, city: e.shelter_city,
    })),
    ...community.map((e) => ({
      id: e.id, type: 'comunidades', to: `/comunidade/${e.community_id}/eventos/${e.id}`, title: e.title, start: e.starts_at,
      place: e.location, by: e.community_name, city: e.city,
    })),
    ...team.map((e) => ({
      id: e.id, type: 'equipe', to: `/organizacoes/${e.club_id}/eventos/${e.id}`, title: e.title, start: e.starts_at,
      place: e.location, by: clubs.find((c) => c.id === e.club_id)?.name,
    })),
  ]
    .map((r) => ({ ...r, at: parseTimestamp(r.start) }))
    // Feira que começou ontem e ainda não acabou continua na agenda.
    .filter((r) => r.at && (r.at >= today || r.type === 'feiras'))
    .sort((a, b) => a.at - b.at);
}

/** Dados para o Google mostrar o evento na busca. O React grava como texto, então nada daqui vira marcação. */
function jsonLd(rows) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: rows.filter((r) => r.type !== 'equipe').slice(0, 20).map((r, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Event',
        name: r.title,
        startDate: r.at.toISOString(),
        endDate: parseTimestamp(r.end)?.toISOString(),
        location: { '@type': 'Place', name: r.place || r.city || 'Brasil', address: r.place || r.city || 'Brasil' },
        organizer: { '@type': 'Organization', name: r.by || 'Viralata' },
        url: `${window.location.origin}${r.to}`,
      },
    })),
  });
}

export default function EventsUnified() {
  const t = useSiteText();
  const [params, setParams] = useSearchParams();
  const fairs = useUpcomingPublicExhibitions();
  const community = useUpcomingCommunityEvents();
  const teamEnabled = useFeatureFlag(FEATURE_FLAG.SHELTER_EVENTS_V1);
  const { data: clubs = NONE } = useMyClubs();
  const { data: team = NONE } = useAvailableEvents();

  const today = new Date().setHours(0, 0, 0, 0);
  const rows = toRows({ fairs: fairs.data || NONE, community: community.data || NONE, team: teamEnabled ? team : NONE, clubs, today });
  const types = TYPES.filter((t) => rows.some((r) => r.type === t.value));
  const cities = [...new Set(rows.map((r) => r.city).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  // Filtro do endereço que não existe mais na agenda não esconde tudo.
  const type = types.some((t) => t.value === params.get('tipo')) ? params.get('tipo') : '';
  const city = cities.includes(params.get('cidade')) ? params.get('cidade') : '';
  const setFilter = (key, value) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (value) next.set(key, value);
    else next.delete(key);
    return next;
  }, { replace: true });

  const shown = rows.filter((r) => (!type || r.type === type) && (!city || r.city === city));
  const groups = PERIODS.map(([label, until], i) => [label, shown.filter((r) => {
    const days = (r.at - today) / DAY;
    return days < until && days >= (i ? PERIODS[i - 1][1] : -Infinity);
  })]).filter(([, list]) => list.length);
  const loading = fairs.isLoading || community.isLoading;
  const failed = [fairs, community].filter((q) => q.isError);

  return (
    <div className="arena-page mx-auto max-w-5xl space-y-6 px-4 py-6 pb-24 sm:px-6" data-testid="events-page">
      <Seo title="Eventos" description="Feiras de adoção e eventos das comunidades de proteção animal: dia, hora e lugar." />
      {rows.length > 0 && <script type="application/ld+json">{jsonLd(rows)}</script>}

      <header>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{t('eventos.titulo')}</h1>
        <p className="mt-1 text-muted-foreground">{t('eventos.frase')}</p>
      </header>

      {(types.length > 1 || cities.length > 1) && (
        <div className="space-y-3 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:space-y-0">
          {types.length > 1 && (
            <FilterChipsRow
              field="tipo" ariaLabel="Tipo de evento" value={type} onChange={(v) => setFilter('tipo', v)}
              options={[{ value: '', label: 'Todos' }, ...types]}
            />
          )}
          {cities.length > 1 && (
            <select
              aria-label="Cidade" value={city} onChange={(e) => setFilter('cidade', e.target.value)}
              className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground sm:ml-auto sm:w-56"
            >
              <option value="">Todas as cidades</option>
              {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
        </div>
      )}

      {failed.length > 0 && (
        <ErrorState title="Parte da agenda não carregou" description="Confira a internet e tente de novo." onRetry={() => failed.forEach((q) => q.refetch())} />
      )}
      {loading && (
        <div className="grid gap-3 sm:grid-cols-2" aria-label="Carregando a agenda">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      )}
      {!loading && !failed.length && rows.length === 0 && (
        <EmptyState icon={CalendarDays} title="Nenhum evento marcado por enquanto" description="Quando um abrigo marcar uma feira de adoção ou uma comunidade marcar um encontro, aparece aqui." />
      )}
      {!loading && rows.length > 0 && shown.length === 0 && (
        <EmptyState icon={CalendarDays} title="Nada com esse filtro" description="Tente outra cidade ou outro tipo de evento." />
      )}
      {!loading && groups.map(([label, list]) => (
        <section key={label} className="space-y-3">
          <h2 className="text-lg font-bold text-foreground">{label}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {list.map((r) => (
              <li key={`${r.type}-${r.id}`}>
                <EventCard to={r.to} kind={KIND[r.type]} title={r.title} start={r.start} end={r.end} place={r.place || r.city} by={r.by} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
