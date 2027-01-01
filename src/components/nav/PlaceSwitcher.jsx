/** "Onde você está": um seletor só para a área da pessoa e tudo o que ela administra. */
import { Link } from 'react-router-dom';
import { Check, ChevronDown, Plus } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PLACE_ICON } from '@/core/domain/places';
import { usePlaces } from '@/core/hooks/usePlaces';
import { cn } from '@/core/lib/utils';

export default function PlaceSwitcher() {
  const { places, current, isLoading } = usePlaces();
  if (isLoading || places.length < 2) return null;
  const CurrentIcon = PLACE_ICON[current.type];

  return (
    // Sem travar a página: o resto continua disponível para o leitor de tela.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Você está em ${current.name}. Trocar de lugar`}
          className="flex min-h-10 min-w-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CurrentIcon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="max-w-[6.5rem] truncate sm:max-w-[12rem]">{current.name}</span>
          <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[70vh] w-72 overflow-y-auto">
        <DropdownMenuLabel>Onde você está</DropdownMenuLabel>
        {places.map((place) => {
          const Icon = PLACE_ICON[place.type];
          const here = place.key === current.key;
          return (
            <DropdownMenuItem key={place.key} asChild>
              <Link to={place.to} aria-current={here ? 'true' : undefined} className={cn('flex min-h-12 cursor-pointer items-center gap-3', here && 'bg-primary/10')}>
                <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{place.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{place.role}</span>
                </span>
                {here && <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
              </Link>
            </DropdownMenuItem>
          );
        })}
        <DropdownMenuSeparator />
        {[['/entrar/abrigo', 'Entrar ou cadastrar abrigo'], ['/entrar/comunidade', 'Entrar ou criar comunidade']].map(([to, label]) => (
          <DropdownMenuItem key={to} asChild>
            <Link to={to} className="flex min-h-10 cursor-pointer items-center gap-3"><Plus className="h-4 w-4 shrink-0" aria-hidden="true" /> {label}</Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
