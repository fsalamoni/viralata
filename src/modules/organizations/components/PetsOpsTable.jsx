/**
 * Lista de pets do abrigo: busca, filtros e ordem. No celular cada linha mostra
 * foto, nome e situação; as outras colunas aparecem conforme a tela cresce.
 * A linha abre a gestão do pet; quem não cuida dos animais vai à página pública.
 */
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronDown, ChevronRight, ChevronUp, ChevronsUpDown, HeartHandshake, History, PawPrint, Search, SlidersHorizontal, Stethoscope, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/core/lib/utils';
import { plural } from '@/core/utils/plural';
import { parseTimestamp } from '@/core/utils/timestamp';
import {
  AGE_LABEL, GENDER_LABEL, SIZE_LABEL, SPECIES_LABEL as KNOWN_SPECIES, STATUS_LABEL, STATUS_TONE,
  petDisplayName, petNumber, petPhotoUrl, petSummaryLine,
} from '@/modules/pets/domain/petSummary';
import { photoFocusPosition } from '@/modules/pets/domain/photoFocus';
import { CURRENT_LOCATION_LABELS, daysInShelter } from '@/modules/shelter/domain/core/animal';

const SPECIES_LABEL = { ...KNOWN_SPECIES, other: 'Outro' };
const NEUTERED_LABEL = { true: 'Sim', false: 'Não' };
const neutered = (pet) => String(Boolean(pet.neutered));
const statusOf = (pet) => (STATUS_LABEL[pet.status] ? pet.status : 'available');
const shortDate = (value) => parseTimestamp(value)?.toLocaleDateString('pt-BR') || '';

/** `value` é o que aparece e o que ordena; `extra`, uma segunda linha menor. */
const COLUMNS = [
  { key: 'species', label: 'Espécie', show: 'md:table-cell', value: (p) => SPECIES_LABEL[p.species] },
  { key: 'age_group', label: 'Idade', show: 'md:table-cell', value: (p) => AGE_LABEL[p.age_group] },
  { key: 'gender', label: 'Sexo', show: 'lg:table-cell', value: (p) => GENDER_LABEL[p.gender] },
  { key: 'size', label: 'Porte', show: 'lg:table-cell', value: (p) => SIZE_LABEL[p.size] },
  { key: 'rescue', label: 'Resgate', show: 'lg:table-cell', value: (p) => p.rescue_number, extra: (p) => shortDate(p.rescue_date) },
  { key: 'days', label: 'Dias', show: 'md:table-cell', value: (p) => daysInShelter(p) },
  { key: 'current_location', label: 'Onde está', show: 'xl:table-cell', value: (p) => CURRENT_LOCATION_LABELS[p.current_location], extra: (p) => p.current_location_notes },
  { key: 'status', label: 'Situação', show: 'md:table-cell', value: (p) => STATUS_LABEL[statusOf(p)], extra: (p) => shortDate(p.status_changed_at) },
];
const SORT_VALUE = {
  pet_seq: (p) => p.pet_seq || 0,
  name: (p) => petDisplayName(p, ''),
  ...Object.fromEntries(COLUMNS.map((c) => [c.key, c.value])),
};

const MAIN_FILTERS = [
  { key: 'status', label: 'Situação', options: STATUS_LABEL, of: statusOf },
  { key: 'species', label: 'Espécie', options: SPECIES_LABEL },
];
const MORE_FILTERS = [
  { key: 'age_group', label: 'Idade', options: AGE_LABEL },
  { key: 'gender', label: 'Sexo', options: GENDER_LABEL },
  { key: 'size', label: 'Porte', options: SIZE_LABEL },
  { key: 'neutered', label: 'Castrado', options: NEUTERED_LABEL, of: neutered },
  { key: 'current_location', label: 'Onde está', options: CURRENT_LOCATION_LABELS },
];
const FILTERS = [...MAIN_FILTERS, ...MORE_FILTERS];

const SHORTCUTS = [
  { tab: 'interests', label: 'Interessados', icon: HeartHandshake },
  { tab: 'health', label: 'Saúde', icon: Stethoscope },
  { tab: 'history', label: 'Histórico', icon: History },
];

const fold = (text) => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Todos os textos do cadastro, para a busca achar por microchip, observação, responsável... */
function texts(value, depth = 0) {
  if (value == null || depth > 5) return [];
  if (typeof value !== 'object') return [String(value)];
  if (typeof value.seconds === 'number') return [shortDate(value)];
  return Object.values(value).flatMap((v) => texts(v, depth + 1));
}

function searchText(pet) {
  const labels = COLUMNS.flatMap((c) => [c.value(pet), c.extra?.(pet)]);
  return fold([...texts(pet), ...labels, pet.neutered ? 'castrado' : 'não castrado', petNumber(pet)].filter(Boolean).join(' '));
}

function compare(a, b) {
  if (typeof a === 'number' || typeof b === 'number') return (a ?? -1) - (b ?? -1);
  return String(a || '').localeCompare(String(b || ''), 'pt-BR');
}

export default function PetsOpsTable({ pets = [], canManage = true }) {
  const navigate = useNavigate();
  const [sort, setSort] = useState({ key: 'pet_seq', dir: -1 });
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({});
  const [more, setMore] = useState(false);

  const active = FILTERS.filter((f) => filters[f.key]);
  const hiddenActive = MORE_FILTERS.filter((f) => filters[f.key]).length;
  const filtering = active.length > 0 || query.trim() !== '';

  const rows = useMemo(() => {
    const terms = fold(query).split(/\s+/).filter(Boolean);
    const on = FILTERS.filter((f) => filters[f.key]);
    return pets
      .filter((pet) => on.every((f) => (f.of ? f.of(pet) : pet[f.key]) === filters[f.key]))
      .filter((pet) => {
        if (terms.length === 0) return true;
        const text = searchText(pet);
        return terms.every((t) => text.includes(t));
      })
      .sort((a, b) => sort.dir * compare(SORT_VALUE[sort.key](a), SORT_VALUE[sort.key](b)));
  }, [pets, query, filters, sort]);

  const petPath = (pet) => (canManage ? `/pets/${pet.id}` : `/pet/${pet.id}`);
  const clear = () => { setQuery(''); setFilters({}); };

  const renderFilter = ({ key, label, options }) => (
    <select
      key={key}
      value={filters[key] || ''}
      onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.value }))}
      aria-label={label}
      className={cn(
        'h-11 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-none',
        filters[key] ? 'border-primary font-semibold' : 'border-input',
      )}
    >
      <option value="">{label}: tudo</option>
      {Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  );

  const renderHeader = (key, label, className) => {
    const Icon = sort.key !== key ? ChevronsUpDown : sort.dir > 0 ? ChevronUp : ChevronDown;
    return (
      <TableHead key={key} className={cn('px-3 py-2', className)} aria-sort={sort.key !== key ? undefined : sort.dir > 0 ? 'ascending' : 'descending'}>
        <button
          type="button"
          onClick={() => setSort((s) => ({ key, dir: s.key === key ? -s.dir : 1 }))}
          className={cn('inline-flex min-h-9 items-center gap-1 text-xs font-bold', sort.key === key ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}
        >
          {label} <Icon className="h-3 w-3" aria-hidden="true" />
        </button>
      </TableHead>
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative w-full sm:w-auto sm:min-w-[240px] sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nome, número, microchip..."
            aria-label="Buscar pets por qualquer informação"
            className="h-11 pl-9"
          />
        </div>
        {MAIN_FILTERS.map(renderFilter)}
        <Button type="button" variant="outline" className="h-11 w-full sm:w-auto" aria-expanded={more} onClick={() => setMore((v) => !v)}>
          <SlidersHorizontal className="mr-1.5 h-4 w-4" aria-hidden="true" /> Mais filtros{hiddenActive > 0 && ` (${hiddenActive})`}
        </Button>
      </div>
      {more && <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">{MORE_FILTERS.map(renderFilter)}</div>}

      <div className="flex min-h-9 items-center justify-between gap-2 text-sm text-muted-foreground">
        <p aria-live="polite">{filtering ? `${rows.length} de ${plural(pets.length, 'pet')}` : plural(pets.length, 'pet')}</p>
        {filtering && (
          <Button type="button" variant="ghost" size="sm" onClick={clear}><X className="mr-1 h-4 w-4" aria-hidden="true" /> Limpar filtros</Button>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={PawPrint}
          title={filtering ? 'Nenhum pet com esses filtros' : 'Nenhum pet cadastrado'}
          description={filtering ? 'Mude a busca ou limpe os filtros.' : 'Cadastre o primeiro ou importe uma planilha.'}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <Table>
            <TableHeader className="hidden md:table-header-group">
              <TableRow className="bg-secondary/60">
                {renderHeader('name', 'Pet')}
                {COLUMNS.map((c) => renderHeader(c.key, c.label, cn('hidden', c.show)))}
                {canManage && <TableHead><span className="sr-only">Atalhos</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((pet) => {
                const photo = petPhotoUrl(pet);
                const name = petDisplayName(pet, 'Sem nome');
                const days = daysInShelter(pet);
                return (
                  <TableRow key={pet.id} className="cursor-pointer transition-colors hover:bg-secondary/40" onClick={() => navigate(petPath(pet))}>
                    <TableCell className="px-3 py-2.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary text-muted-foreground md:h-11 md:w-11">
                          {photo
                            ? <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover" style={{ objectPosition: photoFocusPosition(pet.photo_focus, photo) }} />
                            : <PawPrint className="h-5 w-5" aria-hidden="true" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <Link
                            to={petPath(pet)}
                            onClick={(e) => e.stopPropagation()}
                            data-testid={`pets-ops-id-${pet.id}`}
                            className="block font-semibold text-foreground hover:underline"
                          >
                            {name}
                          </Link>
                          <span className="block text-xs text-muted-foreground">{petNumber(pet)}</span>
                          <span className="block text-xs text-muted-foreground md:hidden">{petSummaryLine(pet)}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-2 md:hidden">
                            <StatusTag pet={pet} />
                            {days > 0 && <span className="text-xs text-muted-foreground">{plural(days, 'dia')} no abrigo</span>}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground md:hidden" aria-hidden="true" />
                      </div>
                    </TableCell>
                    {COLUMNS.map((c) => (
                      <TableCell key={c.key} className={cn('hidden px-3 py-2.5 text-sm text-muted-foreground', c.show)}>
                        {c.key === 'status' ? <StatusTag pet={pet} /> : c.value(pet)}
                        {c.extra?.(pet) && <span className="mt-0.5 block max-w-40 truncate text-xs">{c.extra(pet)}</span>}
                      </TableCell>
                    ))}
                    {canManage && (
                      <TableCell className="hidden px-3 py-2.5 md:table-cell">
                        <div className="flex">
                          {SHORTCUTS.map(({ tab, label, icon: Icon }) => (
                            <Button key={tab} asChild variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground">
                              <Link to={`/pets/${pet.id}?tab=${tab}`} onClick={(e) => e.stopPropagation()} title={label} aria-label={`${label} de ${name}`}>
                                <Icon className="h-4 w-4" aria-hidden="true" />
                              </Link>
                            </Button>
                          ))}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function StatusTag({ pet }) {
  const status = statusOf(pet);
  return <span className={cn('inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_TONE[status])}>{STATUS_LABEL[status]}</span>;
}
