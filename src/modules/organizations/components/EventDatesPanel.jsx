import React, { useState } from 'react';
import { toast } from 'sonner';
import { Award, CalendarDays, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ErrorState } from '@/components/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { useConfirm } from '@/components/ui/confirm-provider';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { toLocalInput } from '@/core/utils/time';
import {
  useEventDates,
  useAddEventDate,
  useUpdateEventDate,
  useDeleteEventDate,
  useEventDateRsvps,
  useSetEventDateRsvp,
} from '@/modules/organizations/hooks/useClubs';
import { RSVP_STATUS, RSVP_STATUS_LABELS } from '@/modules/organizations/domain/constants';
import { formatEventDate } from '@/modules/organizations/domain/events';
import { downloadEventCertificates } from '@/modules/organizations/services/eventCertificates';

const EMPTY = { date_time: '', location: '', note: '' };

/** Datas do evento, com a resposta de presença de cada pessoa em cada uma. */
export default function EventDatesPanel({ event, canManage, clubName }) {
  const { data: dates = [], isLoading, isError, refetch } = useEventDates(event.id);
  const { data: rsvps = [] } = useEventDateRsvps(event.id);
  const addDate = useAddEventDate(event.id);
  const [adding, setAdding] = useState(false);

  const handleAdd = async (form) => {
    await addDate.mutateAsync({ ...form, club_id: event.club_id });
    toast.success('Data incluída.');
    setAdding(false);
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-foreground">Você vai?</h2>
        {canManage && !adding && (
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> Outra data
          </Button>
        )}
      </div>

      {adding && <DateForm initial={EMPTY} eventLocation={event.location} onSave={handleAdd} onCancel={() => setAdding(false)} />}

      {isLoading && <Skeleton className="h-32 rounded-xl" />}
      {isError && <ErrorState title="Não foi possível carregar as datas" onRetry={refetch} />}
      {!isLoading && !isError && dates.length === 0 && !adding && (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          {canManage ? 'Este evento está sem data. Inclua uma para a equipe responder.' : 'A data ainda não foi marcada.'}
        </p>
      )}
      {dates.map((date) => (
        <DateCard
          key={date.id}
          event={event}
          date={date}
          rsvps={rsvps.filter((r) => r.date_id === date.id)}
          canManage={canManage}
          clubName={clubName}
        />
      ))}
    </section>
  );
}

function DateForm({ initial, eventLocation, onSave, onCancel }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
    } catch (err) {
      toast.error(err.message || 'Não foi possível salvar a data.');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 rounded-xl border border-primary/30 bg-card p-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="date_time">Data e hora</Label>
        <Input id="date_time" type="datetime-local" value={form.date_time} onChange={setField('date_time')} required />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="date_location">Local, se for outro</Label>
        <Input id="date_location" value={form.location} onChange={setField('location')} maxLength={160} placeholder={eventLocation || ''} />
      </div>
      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor="date_note">Observação (opcional)</Label>
        <Input id="date_note" value={form.note} onChange={setField('note')} maxLength={200} placeholder="Ex.: chegar 30 minutos antes" />
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" size="sm" disabled={saving}>{saving ? 'Salvando…' : 'Salvar data'}</Button>
      </div>
    </form>
  );
}

function DateCard({ event, date, rsvps, canManage, clubName }) {
  const { user } = useAuth();
  const confirmDialog = useConfirm();
  const setRsvp = useSetEventDateRsvp(event);
  const updateDate = useUpdateEventDate(event.id);
  const deleteDate = useDeleteEventDate(event.id);
  const [editing, setEditing] = useState(false);
  const [certificatesOpen, setCertificatesOpen] = useState(false);

  const myStatus = rsvps.find((r) => r.user_id === user?.uid)?.status;
  const going = rsvps.filter((r) => r.status === RSVP_STATUS.GOING);
  const isPast = !!date.date_time && new Date(date.date_time).getTime() < Date.now();
  const location = date.location || event.location;

  const handleRsvp = async (status) => {
    try {
      await setRsvp.mutateAsync({ dateId: date.id, status });
    } catch (err) {
      toast.error(err.message || 'Não foi possível responder.');
    }
  };

  const handleSave = async (form) => {
    await updateDate.mutateAsync({ dateId: date.id, updates: form });
    toast.success('Data atualizada.');
    setEditing(false);
  };

  const handleDelete = async () => {
    const ok = await confirmDialog({
      title: 'Remover esta data?',
      description: 'As respostas dadas a ela também somem.',
      confirmLabel: 'Remover',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteDate.mutateAsync(date.id);
      toast.success('Data removida.');
    } catch (err) {
      toast.error(err.message || 'Não foi possível remover.');
    }
  };

  if (editing) {
    return (
      <DateForm
        initial={{ date_time: toLocalInput(date.date_time), location: date.location || '', note: date.note || '' }}
        eventLocation={event.location}
        onSave={handleSave}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <article className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1 text-sm text-muted-foreground">
          <h3 className="flex items-center gap-1.5 font-semibold text-foreground">
            <CalendarDays className="h-4 w-4 shrink-0 text-primary" /> {formatEventDate(date.date_time)}
          </h3>
          {location && <p className="flex items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0" /> {location}</p>}
          {date.note && <p>{date.note}</p>}
        </div>
        {canManage && (
          <div className="flex shrink-0">
            <Button variant="ghost" size="icon" onClick={() => setEditing(true)} aria-label="Editar data"><Pencil className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" onClick={handleDelete} aria-label="Remover data"><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div>
        )}
      </div>

      {!isPast && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Sua presença">
          {Object.values(RSVP_STATUS).map((status) => (
            <Button
              key={status}
              size="sm"
              variant={myStatus === status ? 'default' : 'outline'}
              aria-pressed={myStatus === status}
              disabled={setRsvp.isPending}
              onClick={() => handleRsvp(status)}
            >
              {RSVP_STATUS_LABELS[status]}
            </Button>
          ))}
        </div>
      )}

      {going.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="text-muted-foreground">{isPast ? 'Confirmaram' : 'Vão'} ({going.length}):</span>
          {going.map((r) => <Badge key={r.id} variant="secondary" className="font-normal">{r.user_name}</Badge>)}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{isPast ? 'Ninguém confirmou presença.' : 'Ninguém confirmou ainda.'}</p>
      )}

      {canManage && isPast && going.length > 0 && (
        <Button size="sm" variant="outline" onClick={() => setCertificatesOpen(true)}>
          <Award className="mr-1.5 h-4 w-4" /> Gerar certificados
        </Button>
      )}
      {certificatesOpen && (
        <CertificatesDialog
          people={going}
          onClose={() => setCertificatesOpen(false)}
          details={{ clubName, title: event.title, date: date.date_time, location }}
        />
      )}
    </article>
  );
}

function CertificatesDialog({ people, details, onClose }) {
  const [missed, setMissed] = useState([]);
  const names = people.filter((p) => !missed.includes(p.id)).map((p) => p.user_name);
  const toggle = (id) => setMissed((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleDownload = async () => {
    try {
      await downloadEventCertificates({ ...details, names });
      onClose();
    } catch {
      toast.error('Não foi possível gerar os certificados.');
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Gerar certificados</DialogTitle>
          <DialogDescription>Desmarque quem confirmou e não foi. O PDF sai com uma página por pessoa, para imprimir ou enviar.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-1">
          {people.map((p) => (
            <li key={p.id}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm hover:bg-secondary">
                <input type="checkbox" className="h-5 w-5 accent-primary" checked={!missed.includes(p.id)} onChange={() => toggle(p.id)} />
                {p.user_name}
              </label>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleDownload} disabled={names.length === 0}>Baixar PDF ({names.length})</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
