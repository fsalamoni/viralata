import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { CalendarDays, ChevronRight, Lock, MapPin, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ErrorState } from '@/components/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  useClubEvents,
  useCreateClubEvent,
  useMyMembership,
  useUpdateClubEvent,
} from '@/modules/organizations/hooks/useClubs';
import {
  CLUB_EVENT_TYPE,
  CLUB_EVENT_TYPE_LABELS,
  EVENT_VISIBILITY,
  EVENT_VISIBILITY_LABELS,
  eventTypeLabel,
  isPrivateEvent,
} from '@/modules/organizations/domain/constants';
import { formatEventDate, splitEvents } from '@/modules/organizations/domain/events';

const FIELD = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

export default function ClubEventsTab({ clubId }) {
  const navigate = useNavigate();
  const { data: events = [], isLoading, isError, refetch } = useClubEvents(clubId);
  const { data: membership } = useMyMembership(clubId);
  const [createOpen, setCreateOpen] = useState(false);
  const { upcoming, past } = splitEvents(events);
  const createButton = membership && (
    <Button size="sm" onClick={() => setCreateOpen(true)}>
      <Plus className="mr-1.5 h-4 w-4" /> Criar evento
    </Button>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-[1_1_14rem] text-sm text-muted-foreground">
          Reuniões, mutirões e confraternizações de quem faz o abrigo. Para feiras de adoção abertas ao público, use Feiras de adoção.
        </p>
        {events.length > 0 && createButton}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : isError ? (
        <ErrorState title="Não foi possível carregar os eventos" onRetry={refetch} />
      ) : upcoming.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Nenhum evento marcado"
          description="Crie um evento e a equipe recebe o aviso para responder se vai."
          action={events.length === 0 ? createButton : null}
        />
      ) : (
        <EventList events={upcoming} clubId={clubId} />
      )}

      {past.length > 0 && (
        <details className="space-y-3">
          <summary className="cursor-pointer text-sm font-medium text-muted-foreground">Já aconteceram ({past.length})</summary>
          <EventList events={past} clubId={clubId} />
        </details>
      )}

      <EventFormDialog
        clubId={clubId}
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(id) => navigate(`/organizacoes/${clubId}/eventos/${id}`)}
      />
    </div>
  );
}

function EventList({ events, clubId }) {
  return (
    <ul className="space-y-3">
      {events.map((event) => (
        <li key={event.id}>
          <Link
            to={`/organizacoes/${clubId}/eventos/${event.id}`}
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="outline">{eventTypeLabel(event.type)}</Badge>
                {isPrivateEvent(event) && <Badge variant="secondary"><Lock className="mr-1 h-3 w-3" /> Só convidados</Badge>}
              </div>
              <h2 className="font-semibold text-foreground">{event.title}</h2>
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><CalendarDays className="h-4 w-4 shrink-0" /> {formatEventDate(event.starts_at)}</p>
              {event.location && <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="h-4 w-4 shrink-0" /> {event.location}</p>}
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Cria ou edita. As datas de um evento já criado são mudadas na página dele. */
export function EventFormDialog({ clubId, event, open, onClose, onCreated }) {
  const createEvent = useCreateClubEvent(clubId);
  const updateEvent = useUpdateClubEvent(clubId);
  const [form, setForm] = useState({});

  useEffect(() => {
    if (!open) return;
    setForm({
      title: event?.title || '',
      description: event?.description || '',
      type: event?.type || CLUB_EVENT_TYPE.MEETING,
      location: event?.location || '',
      starts_at: '',
      visibility: event?.visibility || EVENT_VISIBILITY.PUBLIC,
    });
  }, [open, event]);

  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (event) {
        await updateEvent.mutateAsync({ eventId: event.id, updates: form });
        toast.success('Evento atualizado.');
      } else {
        const id = await createEvent.mutateAsync(form);
        toast.success(form.visibility === EVENT_VISIBILITY.PRIVATE ? 'Evento criado. Agora convide as pessoas.' : 'Evento criado. A equipe foi avisada.');
        onCreated?.(id);
      }
      onClose();
    } catch (err) {
      toast.error(err.message || 'Não foi possível salvar o evento.');
    }
  };

  const pending = createEvent.isPending || updateEvent.isPending;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{event ? 'Editar evento' : 'Criar evento'}</DialogTitle>
          <DialogDescription>
            {event ? 'As datas são mudadas na página do evento.' : 'Se houver mais de um dia, inclua os outros depois de criar.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="event_title">Nome do evento</Label>
            <Input id="event_title" value={form.title || ''} onChange={setField('title')} maxLength={120} required placeholder="Ex.: Mutirão de banho" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="event_type">Tipo</Label>
              <select id="event_type" value={form.type} onChange={setField('type')} className={`h-10 ${FIELD}`}>
                {Object.entries(CLUB_EVENT_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            {!event && (
              <div className="space-y-2">
                <Label htmlFor="event_when">Data e hora</Label>
                <Input id="event_when" type="datetime-local" value={form.starts_at || ''} onChange={setField('starts_at')} required />
              </div>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="event_location">Local</Label>
            <Input id="event_location" value={form.location || ''} onChange={setField('location')} maxLength={160} placeholder="Endereço ou link da reunião" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="event_visibility">Quem participa</Label>
            <select id="event_visibility" value={form.visibility} onChange={setField('visibility')} className={`h-10 ${FIELD}`}>
              {Object.entries(EVENT_VISIBILITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="event_description">Descrição (opcional)</Label>
            <textarea id="event_description" value={form.description || ''} onChange={setField('description')} rows={3} maxLength={1000} className={FIELD} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={pending}>{pending ? 'Salvando…' : (event ? 'Salvar' : 'Criar evento')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
