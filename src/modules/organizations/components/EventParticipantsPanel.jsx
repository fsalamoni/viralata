import React, { useState } from 'react';
import { toast } from 'sonner';
import { UserPlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { UserAvatar } from '@/components/ui/user-avatar';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  useClubMembers,
  useEventInvites,
  useInviteToEvent,
  useRemoveEventInvite,
} from '@/modules/organizations/hooks/useClubs';
import { INVITE_SOURCE, INVITE_STATUS, INVITE_STATUS_LABELS } from '@/modules/organizations/domain/constants';

/** Convidados de um evento privado. Só quem cuida do evento vê e convida. */
export default function EventParticipantsPanel({ event, clubId }) {
  const { data: invites = [], isLoading } = useEventInvites(event.id);
  const removeInvite = useRemoveEventInvite(event.id);
  const [inviteOpen, setInviteOpen] = useState(false);

  const handleRemove = async (invite) => {
    try {
      await removeInvite.mutateAsync(invite.user_id);
      toast.success(`${invite.user_name} saiu da lista.`);
    } catch (err) {
      toast.error(err.message || 'Não foi possível remover.');
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-foreground">Convidados ({invites.length})</h2>
        <Button size="sm" onClick={() => setInviteOpen(true)}><UserPlus className="mr-1.5 h-4 w-4" /> Convidar</Button>
      </div>
      {isLoading ? <Skeleton className="h-20 rounded-xl" /> : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4">
          {invites.map((invite) => (
            <li key={invite.id} className="flex items-center gap-3 py-2">
              <UserAvatar name={invite.user_name} photoUrl={invite.user_photo} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{invite.user_name}</span>
              <Badge variant={invite.status === INVITE_STATUS.GOING ? 'success' : 'secondary'}>
                {invite.user_id === event.created_by ? 'Organiza' : invite.status === INVITE_STATUS.INVITED ? 'Sem resposta' : INVITE_STATUS_LABELS[invite.status]}
              </Badge>
              {invite.user_id !== event.created_by && (
                <Button variant="ghost" size="icon" onClick={() => handleRemove(invite)} aria-label={`Tirar ${invite.user_name} da lista`}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {inviteOpen && <InviteDialog event={event} clubId={clubId} invites={invites} onClose={() => setInviteOpen(false)} />}
    </section>
  );
}

function InviteDialog({ event, clubId, invites, onClose }) {
  const invite = useInviteToEvent(event);
  const { data: members = [], isLoading } = useClubMembers(clubId);
  const [search, setSearch] = useState('');
  const invited = new Set(invites.map((i) => i.user_id));
  const people = members.filter((m) => m.user_id && !invited.has(m.user_id));
  const q = search.trim().toLowerCase();
  const found = people.filter((m) => (m.user_name || '').toLowerCase().includes(q));

  const handleInvite = async (member) => {
    try {
      await invite.mutateAsync({
        user_id: member.user_id,
        user_name: member.user_name || 'Membro',
        user_photo: member.photo_url || '',
        source: INVITE_SOURCE.CLUB,
      });
      toast.success(`Convite enviado para ${member.user_name || 'a pessoa'}.`);
    } catch (err) {
      toast.error(err.message || 'Não foi possível convidar.');
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Convidar para o evento</DialogTitle>
          <DialogDescription>Cada pessoa recebe um aviso para responder se vai.</DialogDescription>
        </DialogHeader>
        {people.length > 6 && <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nome" aria-label="Buscar por nome" />}
        {isLoading ? <Skeleton className="h-20 rounded-xl" /> : found.length === 0 ? (
          <p className="text-sm text-muted-foreground">{q ? 'Ninguém com esse nome.' : 'Toda a equipe já foi convidada.'}</p>
        ) : (
          <ul className="divide-y divide-border">
            {found.map((m) => (
              <li key={m.user_id} className="flex items-center gap-3 py-2">
                <UserAvatar name={m.user_name} photoUrl={m.photo_url} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{m.user_name || 'Membro'}</span>
                <Button size="sm" variant="outline" disabled={invite.isPending} onClick={() => handleInvite(m)}>Convidar</Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
