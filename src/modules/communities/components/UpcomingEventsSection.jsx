/**
 * Bloco "Próximos eventos" do /perfil: eventos de comunidade a que a pessoa
 * respondeu "vou" ou "talvez".
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, ChevronRight } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { useMyUpcomingCommunityEvents } from '../hooks/useCommunities';

const formatDate = (at) => new Date(at).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export function UpcomingEventsSection({ userUid }) {
  const { data: events = [], isLoading, isError } = useMyUpcomingCommunityEvents(userUid);

  return (
    <section id="proximos-eventos" className="rounded-[24px] p-6 lg:p-7">
      <div className="arena-section-card-header">
        <h3 className="arena-section-card-title flex items-center gap-2 text-base font-bold">
          <Calendar className="w-[19px] h-[19px] text-accent" /> Próximos eventos
        </h3>
        <p className="arena-section-card-description">
          Eventos de comunidades onde você confirmou presença.
        </p>
      </div>
      <div className="arena-section-card-body p-0 pt-4">
        {isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="h-14 w-full rounded-lg" />
          </div>
        )}
        {isError && (
          <p className="text-sm text-muted-foreground">
            Não foi possível carregar os eventos.
          </p>
        )}
        {!isLoading && !isError && events.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Você não tem eventos próximos. Explore{' '}
            <Link to="/comunidade" className="underline text-primary">comunidades</Link>{' '}
            e participe para vê-los aqui.
          </p>
        )}
        {!isLoading && !isError && events.length > 0 && (
          <ul className="space-y-2" role="list">
            {events.map((ev) => (
              <li
                key={ev.id}
                className="rounded-lg border border-border p-3 hover:bg-secondary/30 transition"
              >
                <div className="flex flex-wrap items-start gap-2">
                  <div className="flex-[1_1_12rem] min-w-0">
                    <p className="text-sm font-semibold text-foreground">
                      {ev.title || 'Evento'}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mt-1">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {formatDate(ev.at)}
                      </span>
                      {ev.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {ev.location}
                        </span>
                      )}
                    </div>
                  </div>
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className="shrink-0"
                    aria-label={`Ver detalhes de ${ev.title || 'evento'}`}
                  >
                    <Link to={`/comunidade/${ev.community_id}/eventos/${ev.id}`}>
                      Ver
                      <ChevronRight className="ml-1 h-3 w-3" />
                    </Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default UpcomingEventsSection;
