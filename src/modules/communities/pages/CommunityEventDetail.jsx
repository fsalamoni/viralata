/** Evento de uma comunidade: quando, onde, quem vai e a resposta de quem está vendo. */
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, CalendarX, MapPin, Pencil, Trash2, Users } from 'lucide-react';
import ErrorState from '@/components/ErrorState';
import EventActions from '@/components/EventActions';
import Seo from '@/components/Seo';
import SocialShare from '@/components/SocialShare';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { parseTimestamp } from '@/core/utils/timestamp';
import { eventWhen } from '@/core/utils/time';
import { run } from '@/modules/shelter/components/operations/shared';
import CommunityEventParticipantsPanel from '../components/CommunityEventParticipantsPanel';
import { CommunityEventForm } from '../components/CommunityEventForm';
import { COMMUNITY_PERMISSION } from '../domain/constants';
import { hasCommunityPermission } from '../domain/permissions';
import {
  useCommunity, useCommunityEvent, useDeleteCommunityEvent, useMyCommunityMembership,
} from '../hooks/useCommunities';

export default function CommunityEventDetail() {
  const { communityId, eventId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const page = useArenaPageClasses('arena-page mx-auto max-w-3xl space-y-4 px-4 py-6 pb-12');
  const [editing, setEditing] = useState(false);
  const { data: community } = useCommunity(communityId);
  const { data: membership } = useMyCommunityMembership(communityId);
  const { data: event, isLoading, isError, refetch } = useCommunityEvent(communityId, eventId);
  const remove = useDeleteCommunityEvent();
  const listPath = `/comunidade/${communityId}?tab=eventos`;

  if (isLoading) {
    return (
      <div className={page}>
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }
  if (isError || !event) {
    return (
      <div className={page}>
        {isError
          ? <ErrorState title="Não deu para abrir o evento" description="Confira a internet e tente de novo." onRetry={refetch} />
          : (
            <EmptyState
              icon={CalendarX} title="Evento não encontrado" description="Ele pode ter sido cancelado."
              action={<Button asChild><Link to="/eventos">Ver a agenda</Link></Button>}
            />
          )}
      </div>
    );
  }

  const when = eventWhen(event.starts_at);
  const isPast = parseTimestamp(event.starts_at) < new Date().setHours(0, 0, 0, 0);
  // Editar é de quem criou; excluir, também de quem cuida dos eventos da comunidade.
  const canEdit = Boolean(user) && event.created_by === user.uid;
  const canDelete = canEdit || (Boolean(user) && (community?.owner_id === user.uid
    || hasCommunityPermission(community, membership, COMMUNITY_PERMISSION.EVENTS, user.uid)));

  const handleDelete = async () => {
    const ok = await confirmDialog({ title: 'Excluir este evento?', description: 'As respostas de quem ia também se perdem.', confirmLabel: 'Excluir evento' });
    if (ok && await run(remove, event.id, 'Evento excluído.')) navigate(listPath, { replace: true });
  };

  return (
    <div className={page}>
      <Seo title={event.title} description={`${when}${event.location ? `, ${event.location}` : ''}`} />
      <Button asChild variant="ghost" size="sm">
        <Link to={listPath}><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Eventos da comunidade</Link>
      </Button>

      <section className="arena-section-card space-y-4 rounded-2xl p-5 sm:p-8">
        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">{event.title}</h1>
        <div className="space-y-2 text-foreground">
          <p className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span className="block first-letter:uppercase">{when}</span>
          </p>
          {event.location && (
            <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" /> {event.location}</p>
          )}
          {community && (
            <p className="flex items-start gap-2">
              <Users className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <Link to={`/comunidade/${communityId}`} className="underline underline-offset-2 hover:text-primary">{community.name}</Link>
            </p>
          )}
        </div>
        {event.description && <p className="whitespace-pre-wrap leading-relaxed text-muted-foreground">{event.description}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {!isPast && (
            <EventActions id={event.id} title={event.title} description={event.description} location={event.location} start={event.starts_at} />
          )}
          {!isPast && (
            <SocialShare
              path={`/comunidade/${communityId}/eventos/${event.id}`} title={event.title}
              text={`${event.title}: ${when}.${event.location ? ` ${event.location}` : ''}`}
            />
          )}
          {canEdit && <Button variant="outline" onClick={() => setEditing(true)}><Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" /> Editar</Button>}
          {canDelete && <Button variant="ghost" className="text-destructive" onClick={handleDelete}><Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Excluir</Button>}
        </div>
      </section>

      <CommunityEventParticipantsPanel event={event} isPast={isPast} />
      {editing && <CommunityEventForm communityId={communityId} event={event} onClose={() => setEditing(false)} />}
    </div>
  );
}
