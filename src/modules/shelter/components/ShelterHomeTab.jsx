/** Início do painel do abrigo: primeiro o que precisa de atenção hoje, depois os números. */
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, FileCheck, Heart, HandCoins, Handshake, Home, ListTodo, MessageCircle, MessageSquareWarning,
  PackageOpen, PawPrint, Pill, Store, UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/core/lib/utils';
import { plural } from '@/core/utils/plural';
import { computeShelterStats } from '@/modules/organizations/domain/shelterOverviewStats';
import { CURRENT_LOCATION_LABELS } from '@/modules/shelter/domain/core/animal';
import { useShelterToday } from '@/modules/shelter/hooks/useShelterToday';

const ICON = {
  medications: Pill,
  tasks_late: ListTodo, tasks_today: ListTodo, tasks_waiting: ListTodo, routines: ListTodo,
  stock: PackageOpen, loans: PackageOpen,
  join: UserPlus, foster_late: Home, foster_ending: Home, chats: MessageCircle, ombud: MessageSquareWarning,
  receipts: HandCoins, godparents: HandCoins, orders: Store,
  certificates: FileCheck, certificates_ending: FileCheck, sponsors: Handshake, sponsors_ending: Handshake,
};
const STATUS_LABEL = { available: 'Disponíveis', in_process: 'Em processo', adopted: 'Adotados', unavailable: 'Indisponíveis' };
const SPECIES_LABEL = { dog: 'Cachorros', cat: 'Gatos', rabbit: 'Coelhos', bird: 'Pássaros', other: 'Outros' };

const card = 'rounded-2xl border border-border bg-card';

function Today({ clubId, has, pets }) {
  const { items, isLoading, isError, refetch } = useShelterToday(clubId, has, pets);
  // Abrigo que ainda não cadastrou pet: os primeiros passos já dizem o que fazer.
  if (!pets.length && !items.length && !isError) return null;
  return (
    <section aria-labelledby="today-title" data-testid="shelter-today">
      <h2 id="today-title" className="mb-3 text-lg font-bold text-foreground">Para resolver hoje</h2>
      {isLoading && items.length === 0 && <Skeleton className="h-28 rounded-2xl" />}
      {!isLoading && !isError && items.length === 0 && (
        <p className={cn(card, 'flex items-center gap-3 p-4 text-sm text-muted-foreground')}>
          <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden="true" />
          Tudo em dia. Nada espera por você agora.
        </p>
      )}
      {items.length > 0 && (
        <ul className={cn(card, 'divide-y divide-border overflow-hidden')}>
          {items.map((item) => {
            const Icon = item.urgent ? AlertTriangle : ICON[item.key] || Heart;
            return (
              <li key={item.key}>
                <Link to={`?tab=${item.tab}`} className="flex min-h-[3.5rem] items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50">
                  <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', item.urgent ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary')}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-foreground">{item.text}</span>
                    {item.hint && <span className="block truncate text-xs text-muted-foreground">{item.hint}</span>}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {isError && (
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground" role="status">
          Parte das informações não carregou.
          <Button variant="link" size="sm" className="h-auto p-0" onClick={refetch}>Tentar de novo</Button>
        </p>
      )}
    </section>
  );
}

function FirstSteps({ has }) {
  const steps = [
    has('animals') && { to: '?tab=animals', icon: PawPrint, title: 'Cadastrar o primeiro pet', text: 'Foto, nome e jeito dele. Leva uns dois minutos.' },
    has('team') && { to: '?tab=team', icon: UserPlus, title: 'Chamar a equipe', text: 'Convide quem ajuda no dia a dia.' },
    has('general') && { to: '?tab=general', icon: Home, title: 'Completar a página do abrigo', text: 'Descrição, contato e fotos para o público.' },
  ].filter(Boolean);
  if (!steps.length) return null;
  return (
    <section aria-labelledby="steps-title">
      <h2 id="steps-title" className="mb-3 text-lg font-bold text-foreground">Comece por aqui</h2>
      <ul className="grid gap-3 sm:grid-cols-3">
        {steps.map(({ to, icon: Icon, title, text }) => (
          <li key={title}>
            <Link to={to} className={cn(card, 'flex h-full items-start gap-3 p-4 transition-colors hover:border-primary/50')}>
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <span>
                <span className="block text-sm font-semibold text-foreground">{title}</span>
                <span className="block text-xs text-muted-foreground">{text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Breakdown({ title, rows, total }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold text-foreground">{title}</h3>
      <ul className="space-y-2">
        {rows.map(([label, value]) => (
          <li key={label} className="text-xs">
            <div className="mb-1 flex justify-between">
              <span className="font-medium text-foreground">{label}</span>
              <span className="tabular-nums text-muted-foreground">{value}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round((value / total) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const rowsOf = (counts, labels) => Object.entries(counts)
  .filter(([, value]) => value > 0)
  .sort((a, b) => b[1] - a[1])
  .map(([key, value]) => [labels[key] || key, value]);

function Numbers({ pets, canSeeRequests }) {
  const stats = useMemo(() => computeShelterStats(pets), [pets]);
  const main = [
    ['Animais', stats.total, 'animals'],
    ['Disponíveis', stats.available, 'animals'],
    ['Em processo', stats.inProcess, canSeeRequests ? 'applications' : 'animals'],
    ['Adotados', stats.adopted, 'animals'],
  ];
  return (
    <section aria-labelledby="numbers-title">
      <h2 id="numbers-title" className="mb-3 text-lg font-bold text-foreground">Números do abrigo</h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {main.map(([label, value, tab]) => (
          <li key={label}>
            <Link to={`?tab=${tab}`} className={cn(card, 'block p-4 transition-colors hover:border-primary/50')}>
              <span className="block text-2xl font-extrabold leading-tight text-foreground">{value}</span>
              <span className="text-xs text-muted-foreground">{label}</span>
            </Link>
          </li>
        ))}
      </ul>
      {stats.total > 0 && (
        <details className={cn(card, 'group mt-3')}>
          <summary className="flex min-h-[2.75rem] cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
            Ver mais números
            <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="space-y-5 border-t border-border p-4">
            <ul className="space-y-1 text-sm text-muted-foreground">
              <li>{plural(stats.newLast30, 'animal cadastrado', 'animais cadastrados')} nos últimos 30 dias.</li>
              <li>{plural(stats.neutered, 'animal castrado', 'animais castrados')}, de {stats.total}.</li>
              {stats.avgStayDays != null && <li>Tempo médio no abrigo: {plural(stats.avgStayDays, 'dia')}.</li>}
              {stats.longest?.id && (
                <li>
                  Há mais tempo no abrigo: <Link className="font-semibold text-primary underline" to={`/pets/${stats.longest.id}`}>{stats.longest.name || 'Animal'}</Link>, {plural(stats.longest.days, 'dia')}.
                </li>
              )}
            </ul>
            <div className="grid gap-5 sm:grid-cols-3">
              <Breakdown title="Por situação" rows={rowsOf(stats.byStatus, STATUS_LABEL)} total={stats.total} />
              <Breakdown title="Por espécie" rows={rowsOf(stats.bySpecies, SPECIES_LABEL)} total={stats.total} />
              <Breakdown title="Por local" rows={rowsOf(stats.byLocation, { ...CURRENT_LOCATION_LABELS, unknown: 'Não informado' })} total={stats.total} />
            </div>
          </div>
        </details>
      )}
    </section>
  );
}

const NONE = [];

/** `has(aba)`: se a pessoa vê aquela aba. Só entra aqui o que ela pode abrir. */
export default function ShelterHomeTab({ clubId, pets = NONE, loadingPets = false, has, showToday }) {
  const empty = !loadingPets && pets.length === 0;
  return (
    <div className="space-y-6" data-testid="org-admin-overview">
      {empty && <FirstSteps has={has} />}
      {showToday && <Today clubId={clubId} has={has} pets={pets} />}
      {loadingPets && <Skeleton className="h-24 rounded-2xl" />}
      {!loadingPets && !empty && <Numbers pets={pets} canSeeRequests={has('applications')} />}
    </div>
  );
}
