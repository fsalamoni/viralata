/** Feiras de adoção no painel do abrigo: a lista e, ao abrir uma (`?feira=<id>`), tudo sobre ela. */
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, ChevronRight, MapPin, PawPrint, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { plural } from '@/core/utils/plural';
import { eventWhen } from '@/core/utils/time';
import {
  EXHIBITION_PHASE_LABELS, exhibitionPhase, splitExhibitions, totalExhibitionAnimals,
} from '@/modules/shelter/domain/operational/exhibition';
import { useExhibitions } from '@/modules/shelter/hooks/useExhibitions';
import { ExhibitionDetails } from './ExhibitionDetails';
import { ExhibitionForm } from './ExhibitionForm';
import { QueryState } from './operations/shared';

const PHASE_VARIANT = { scheduled: 'secondary', now: 'success', to_close: 'warning', completed: 'outline', cancelled: 'outline' };

export function PhaseBadge({ exhibition }) {
  const phase = exhibitionPhase(exhibition);
  return <Badge variant={PHASE_VARIANT[phase]}>{EXHIBITION_PHASE_LABELS[phase]}</Badge>;
}

/** Quando e onde, com o mesmo desenho na lista e na feira aberta. */
export function WhenWhere({ exhibition }) {
  return (
    <div className="space-y-1 text-sm text-muted-foreground">
      <p className="flex items-start gap-2">
        <CalendarDays className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="block first-letter:uppercase">{eventWhen(exhibition.datetime_start, exhibition.datetime_end)}</span>
      </p>
      {exhibition.venue?.address && (
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {exhibition.venue.address}
        </p>
      )}
    </div>
  );
}

function ExhibitionRows({ list, onOpen }) {
  return (
    <ul className="space-y-3">
      {list.map((e) => (
        <li key={e.id}>
          <button
            type="button"
            onClick={() => onOpen(e.id)}
            className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/50"
          >
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-foreground">{e.title}</h3>
                <PhaseBadge exhibition={e} />
              </div>
              <WhenWhere exhibition={e} />
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <PawPrint className="h-4 w-4 shrink-0" aria-hidden="true" />
                {totalExhibitionAnimals(e) ? plural(totalExhibitionAnimals(e), 'animal', 'animais') : 'Nenhum animal escolhido'}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function ExhibitionsManager({ shelterClubId: clubId, actor }) {
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(false);
  const query = useExhibitions(clubId);
  const open = (id) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (id) next.set('feira', id);
    else next.delete('feira');
    return next;
  });

  const openId = params.get('feira');
  if (openId) {
    return <ExhibitionDetails key={openId} clubId={clubId} exhibitionId={openId} actor={actor} onBack={() => open(null)} />;
  }

  const newButton = <Button size="sm" onClick={() => setCreating(true)}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Marcar feira</Button>;
  return (
    <div className="space-y-4">
      <QueryState queries={[query]} what="as feiras">
        {() => {
          const { open: next, past } = splitExhibitions(query.data);
          if (!query.data.length) {
            return (
              <EmptyState
                icon={CalendarDays}
                title="Nenhuma feira marcada"
                description="Marque a data e o lugar, escolha os animais e abra vagas para voluntários. A feira aparece na agenda pública na hora."
                action={newButton}
              />
            );
          }
          return (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="min-w-0 flex-[1_1_14rem] text-sm text-muted-foreground">Feiras marcadas aparecem na agenda pública.</p>
                {newButton}
              </div>
              {next.length > 0
                ? <ExhibitionRows list={next} onOpen={open} />
                : <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Nenhuma feira marcada.</p>}
              {past.length > 0 && (
                <details className="space-y-3">
                  <summary className="cursor-pointer py-2 text-sm font-medium text-muted-foreground">Já aconteceram ({past.length})</summary>
                  <ExhibitionRows list={past} onOpen={open} />
                </details>
              )}
            </>
          );
        }}
      </QueryState>
      {creating && <ExhibitionForm clubId={clubId} actor={actor} onSaved={open} onClose={() => setCreating(false)} />}
    </div>
  );
}

export default ExhibitionsManager;
