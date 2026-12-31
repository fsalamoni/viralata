/** Um evento em qualquer lista aberta ao público: dia em destaque, nome, hora, lugar e quem organiza. */
import { Link } from 'react-router-dom';
import { parseTimestamp } from '@/core/utils/timestamp';
import { eventWhen } from '@/core/utils/time';

export function EventCard({ to, kind, title, start, end, place, by }) {
  const day = parseTimestamp(start);
  return (
    <Link to={to} className="flex h-full gap-4 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/50">
      <span className="flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 text-primary" aria-hidden="true">
        <span className="text-2xl font-bold leading-none">{day ? day.getDate() : '?'}</span>
        {day && <span className="mt-1 text-xs font-semibold uppercase">{day.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span>}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        {kind && <p className="text-xs font-semibold text-muted-foreground">{kind}</p>}
        <h3 className="line-clamp-2 font-semibold text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground first-letter:uppercase">{eventWhen(start, end)}</p>
        {place && <p className="line-clamp-2 text-sm text-muted-foreground">{place}</p>}
        {by && <p className="truncate text-sm text-muted-foreground">Por {by}</p>}
      </div>
    </Link>
  );
}

export default EventCard;
