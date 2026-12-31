/** Convite para a equipe de um abrigo, com aceitar e recusar no mesmo lugar. */
import { UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { run } from '@/modules/shelter/components/operations/shared';
import { useRespondClubInviteFromNotification } from '../hooks/useClubs';

export default function TeamInvite({ invite, onAccepted }) {
  const respond = useRespondClubInviteFromNotification();
  const answer = async (decision) => {
    const accepted = decision === 'accept';
    const result = await run(respond, { clubId: invite.club_id, decision }, accepted ? 'Você agora faz parte da equipe.' : 'Convite recusado.');
    if (result && accepted) onAccepted?.();
  };
  return (
    <section aria-label="Convite para a equipe" className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/40 bg-primary/5 p-4">
      <UserPlus className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <p className="min-w-0 flex-[1_1_12rem] text-sm text-foreground">
        <strong>{invite.club_name || 'Um abrigo'}</strong> convidou você para a equipe.
      </p>
      <div className="flex gap-2">
        <Button size="sm" disabled={respond.isPending} onClick={() => answer('accept')}>Aceitar</Button>
        <Button size="sm" variant="ghost" disabled={respond.isPending} onClick={() => answer('decline')}>Recusar</Button>
      </div>
    </section>
  );
}
