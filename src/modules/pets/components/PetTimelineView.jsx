import { useState } from 'react';
import { CirclePlus, Home, MessageSquare, Pencil, Tag, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PET_OPS_CONFIGS } from '@/modules/shelter/domain/operational/petOpsConfigs';
import { usePetTimeline } from '../hooks/usePetTimeline';

const ICONS = { edited: Pencil, deleted: Trash2, status: Tag, note: MessageSquare, shelter: Home, created: CirclePlus };
const PAGE = 15;

const day = (date) => date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
const time = (date) => date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** Tudo o que aconteceu com o pet, por dia. */
export default function PetTimelineView({ pet }) {
  const { events, isLoading } = usePetTimeline(pet);
  const [limit, setLimit] = useState(PAGE);

  if (isLoading) return <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full rounded-2xl" />)}</div>;
  if (events.length === 0) return <p className="text-sm text-muted-foreground">Nada aconteceu ainda.</p>;

  const days = new Map();
  for (const e of events.slice(0, limit)) days.set(day(e.date), [...(days.get(day(e.date)) ?? []), e]);
  return (
    <div data-testid="pet-timeline-list">
      <ol className="space-y-5">
        {[...days].map(([label, items]) => (
          <li key={label}>
            <h3 className="mb-2 text-sm font-bold text-muted-foreground">{label}</h3>
            <ul className="space-y-3">
              {items.map((e) => {
                const Icon = ICONS[e.icon] || PET_OPS_CONFIGS[e.icon].icon;
                const byline = [e.timed && time(e.date), e.who].filter(Boolean).join(' · ');
                return (
                  <li key={e.id} className="flex gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-semibold text-foreground">{e.title}</p>
                      {e.text && <p className="line-clamp-3 break-words text-sm text-muted-foreground">{e.text}</p>}
                      {byline && <p className="text-xs text-muted-foreground">{byline}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ol>
      {events.length > limit && (
        <Button variant="outline" size="sm" className="mt-4" onClick={() => setLimit(limit + PAGE)}>Ver mais</Button>
      )}
    </div>
  );
}
