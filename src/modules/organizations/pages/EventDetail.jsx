import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, CalendarDays, Lock, MapPin, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { useConfirm } from '@/components/ui/confirm-provider';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useClub, useClubEvent, useDeleteClubEvent, useMyMembership } from '@/modules/organizations/hooks/useClubs';
import { CLUB_ROLE, eventTypeLabel, isPrivateEvent } from '@/modules/organizations/domain/constants';
import { formatEventDate } from '@/modules/organizations/domain/events';
import { isClubOwner } from '@/modules/organizations/domain/permissions';
import { EventFormDialog } from '@/modules/organizations/components/ClubEventsTab';
import EventDatesPanel from '@/modules/organizations/components/EventDatesPanel';
import EventParticipantsPanel from '@/modules/organizations/components/EventParticipantsPanel';
import EventChat from '@/modules/organizations/components/EventChat';
import EventActions from '@/components/EventActions';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';

export default function EventDetail() {
  const { orgId: clubId, eventId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const confirmDialog = useConfirm();
  const { data: club } = useClub(clubId);
  const { data: membership } = useMyMembership(clubId);
  const { data: event, isLoading, isError } = useClubEvent(eventId);
  const deleteEvent = useDeleteClubEvent(clubId);
  const [editOpen, setEditOpen] = useState(false);
  const pageClass = useArenaPageClasses('arena-page mx-auto max-w-3xl space-y-6 px-5 py-6 pb-12');

  if (isLoading) {
    return (
      <div className={pageClass}>
        <Skeleton className="h-28 rounded-3xl" />
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    );
  }

  // As regras do banco só entregam o evento a quem pode vê-lo.
  if (isError || !event) {
    return (
      <div className={pageClass}>
        <EmptyState
          icon={CalendarDays}
          title="Evento não encontrado"
          description="Ele foi removido ou é só para quem recebeu convite."
          action={<Button asChild><Link to={`/organizacoes/${clubId}`}>Ir para o abrigo</Link></Button>}
        />
      </div>
    );
  }

  const canManage = event.created_by === user?.uid || isClubOwner(club, membership, user?.uid)
    || membership?.role === CLUB_ROLE.ADMIN;

  const handleDelete = async () => {
    const ok = await confirmDialog({
      title: 'Excluir evento?',
      description: `"${event.title}" some para todos, com as respostas e a conversa.`,
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteEvent.mutateAsync(event.id);
      toast.success('Evento excluído.');
      navigate(`/organizacoes/${clubId}/eventos`, { replace: true });
    } catch (err) {
      toast.error(err.message || 'Não foi possível excluir o evento.');
    }
  };

  return (
    <div className={pageClass}>
      <Button asChild variant="ghost" size="sm">
        <Link to={`/organizacoes/${clubId}/eventos`}><ArrowLeft className="mr-1.5 h-4 w-4" /> Eventos da equipe</Link>
      </Button>

      <section className="arena-panel-strong overflow-hidden rounded-3xl p-5 text-white sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="border-0 bg-white/20 text-white">{eventTypeLabel(event.type)}</Badge>
          {isPrivateEvent(event) && (
            <Badge variant="secondary" className="border-0 bg-white/20 text-white"><Lock className="mr-1 h-3 w-3" /> Só convidados</Badge>
          )}
        </div>
        <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">{event.title}</h1>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/90">
          <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 shrink-0" /> {formatEventDate(event.starts_at)}</span>
          {event.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0" /> {event.location}</span>}
        </div>
        {event.description && <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-white/90">{event.description}</p>}
        <EventActions
          className="mt-4"
          id={event.id}
          title={event.title}
          description={event.description}
          location={event.location}
          start={event.starts_at}
        />
        {canManage && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white" onClick={() => setEditOpen(true)}>
              <Pencil className="mr-1.5 h-4 w-4" /> Editar
            </Button>
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/20 hover:text-white" onClick={handleDelete} disabled={deleteEvent.isPending}>
              <Trash2 className="mr-1.5 h-4 w-4" /> Excluir
            </Button>
          </div>
        )}
      </section>

      <EventDatesPanel event={event} canManage={canManage} clubName={club?.name || 'O abrigo'} />
      {canManage && isPrivateEvent(event) && <EventParticipantsPanel event={event} clubId={clubId} />}

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-foreground">Conversa</h2>
        <EventChat eventId={eventId} />
      </section>

      <EventFormDialog clubId={clubId} event={event} open={editOpen} onClose={() => setEditOpen(false)} />
    </div>
  );
}
