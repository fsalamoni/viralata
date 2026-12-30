import { CalendarPlus, Navigation } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { parseTimestamp } from '@/core/utils/timestamp';
import { buildIcs, downloadIcs } from '@/core/lib/ics';

/**
 * "Como chegar" (rota no Google Maps, sem chave nem custo) e "Adicionar à
 * agenda" (.ics gerado no navegador). Flag EVENT_ACTIONS_V1. Nada é gravado.
 * Ideias de fsalamoni/pickleball (maps.js) e fsalamoni/caocipp (ics.js).
 */
export default function EventActions({ id, title, description, location, start, end, className = '' }) {
  const enabled = useFeatureFlag(FEATURE_FLAG.EVENT_ACTIONS_V1);
  if (!enabled) return null;
  const place = String(location || '').trim();
  // Evento por vídeo: o "local" é um link, não um lugar para ir.
  const hasPlace = place && !/^(https?:|www\.|on-?line\b)/i.test(place);
  const startDate = parseTimestamp(start);
  if (!hasPlace && !startDate) return null;

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {hasPlace && (
        <Button asChild variant="secondary" size="sm">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place.slice(0, 300))}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Navigation className="mr-1.5 h-4 w-4" aria-hidden="true" /> Como chegar
          </a>
        </Button>
      )}
      {startDate && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => downloadIcs(buildIcs({
            uid: id, title: title || 'Evento Viralata', description, location: place, start: startDate, end: parseTimestamp(end),
          }))}
        >
          <CalendarPlus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Adicionar à agenda
        </Button>
      )}
    </div>
  );
}
