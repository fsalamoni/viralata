import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  Globe,
  Lock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import EventActions from '@/components/EventActions';
import { useMyCommunityMembership, useCommunityEvent } from '@/modules/communities/hooks/useCommunities';
import { parseTimestamp } from '@/core/utils/timestamp';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import CommunityEventParticipantsPanel from '../components/CommunityEventParticipantsPanel';

function formatDateTime(value) {
  const d = parseTimestamp(value);
  return d && d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function CommunityEventDetail() {
  const { communityId, eventId } = useParams();
  const { data: membership } = useMyCommunityMembership(communityId);
  const { data: event, isLoading, isError } = useCommunityEvent(communityId, eventId);

  const loadingClass = useArenaPageClasses('arena-page mx-auto max-w-4xl space-y-6 px-5 py-6 pb-12');
  const errorClass = useArenaPageClasses('arena-page mx-auto max-w-2xl px-5 py-6 pb-12');
  const successClass = useArenaPageClasses('arena-page mx-auto max-w-4xl space-y-6 px-5 py-6 pb-12');

  if (isLoading) {
    return (
      <div className={loadingClass}>
        <Skeleton className="h-28 rounded-[2rem]" />
        <Skeleton className="h-64 rounded-[2rem]" />
      </div>
    );
  }

  if (isError || !event) {
    return (
      <div className={errorClass}>
        <EmptyState
          icon={CalendarDays}
          title="Evento não encontrado"
          description={
            membership
              ? 'O evento que você procura não existe ou foi removido.'
              : 'Você precisa participar desta comunidade para acessar este evento.'
          }
          action={
            <Button asChild>
              <Link to={membership ? `/comunidade/${communityId}?tab=eventos` : '/comunidade'}>
                {membership ? 'Voltar para eventos' : 'Ver comunidades'}
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  const isPrivate = event.visibility === 'private';
  const when = formatDateTime(event.starts_at);

  return (
    <div className={successClass}>
      <Button asChild variant="ghost" size="sm">
        <Link to={`/comunidade/${communityId}?tab=eventos`}>
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Voltar para eventos
        </Link>
      </Button>

      <section className="arena-panel-strong overflow-hidden rounded-[1.25rem] p-5 sm:rounded-[2rem] sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success" className="rounded-full">
                Evento
              </Badge>
              <Badge
                variant="secondary"
                className="rounded-full bg-white/15 text-white"
              >
                {isPrivate ? (
                  <Lock className="mr-1 h-3 w-3" />
                ) : (
                  <Globe className="mr-1 h-3 w-3" />
                )}
                {isPrivate ? 'Privado' : 'Público'}
              </Badge>
            </div>
            <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
              {event.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-orange-50/85">
              {when && (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-4 w-4" /> {when}
                </span>
              )}
              {event.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4" /> {event.location}
                </span>
              )}
            </div>
          </div>
        </div>
        <EventActions
          className="mt-4"
          id={event.id || eventId}
          title={event.title}
          description={event.description}
          location={event.location}
          start={event.starts_at}
        />
        {event.description && (
          <p className="mt-4 max-w-2xl whitespace-pre-wrap text-sm leading-7 text-orange-50/85">
            {event.description}
          </p>
        )}
      </section>

      <CommunityEventParticipantsPanel event={event} communityId={communityId} />
    </div>
  );
}
