/** Início do painel do abrigo: primeiro o que precisa de atenção hoje, depois os números. */
import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, CheckCircle2, ChevronRight, FileCheck, Heart, HandCoins, Handshake, Home, ListTodo, MessageCircle, MessageSquareWarning,
  PackageOpen, PawPrint, Pill, Store, UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/core/lib/utils';
import { useShelterToday } from '@/modules/shelter/hooks/useShelterToday';

const ICON = {
  medications: Pill,
  tasks_late: ListTodo, tasks_today: ListTodo, tasks_waiting: ListTodo, routines: ListTodo,
  stock: PackageOpen, loans: PackageOpen,
  join: UserPlus, foster_late: Home, foster_ending: Home, chats: MessageCircle, ombud: MessageSquareWarning,
  receipts: HandCoins, godparents: HandCoins, orders: Store,
  certificates: FileCheck, certificates_ending: FileCheck, sponsors: Handshake, sponsors_ending: Handshake,
};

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

function Numbers({ pets, has }) {
  const count = (status) => pets.filter((p) => (p.status || 'available') === status).length;
  const main = [
    ['Animais', pets.length, 'animals'],
    ['Disponíveis', count('available'), 'animals'],
    ['Em processo', count('in_process'), has('applications') ? 'applications' : 'animals'],
    ['Adotados', count('adopted'), 'animals'],
  ];
  return (
    <section aria-labelledby="numbers-title">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="numbers-title" className="text-lg font-bold text-foreground">Números do abrigo</h2>
        {has('numbers') && <Link to="?tab=numbers" className="shrink-0 text-sm font-semibold text-primary hover:underline">Ver relatórios</Link>}
      </div>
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
      {!loadingPets && !empty && <Numbers pets={pets} has={has} />}
    </div>
  );
}
