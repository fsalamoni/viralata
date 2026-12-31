/** Quem pediu para entrar na equipe. Só aparece quando há pedido. */
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/ui/user-avatar';
import { useApproveJoinRequest, useJoinRequests, useRejectJoinRequest } from '@/modules/organizations/hooks/useClubs';

export function ClubJoinRequests({ club }) {
  const { data: requests = [] } = useJoinRequests(club.id);
  const approve = useApproveJoinRequest(club.id);
  const reject = useRejectJoinRequest(club.id);
  const busy = approve.isPending || reject.isPending;
  if (requests.length === 0) return null;

  const answer = async (mutation, request, success) => {
    try {
      await mutation.mutateAsync(request);
      toast.success(success);
    } catch (err) {
      toast.error(err?.message || 'Não foi possível concluir. Tente de novo.');
    }
  };

  return (
    <section className="arena-section-card border-primary/40">
      <div className="arena-section-card-header">
        <h2 className="arena-section-card-title">Pediram para entrar ({requests.length})</h2>
      </div>
      <ul className="arena-section-card-body divide-y divide-border">
        {requests.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 py-2">
            <UserAvatar name={r.user_name} photoUrl={r.photo_url} />
            <span className="min-w-0 flex-1 basis-40">
              <span className="block truncate text-sm font-medium text-foreground">{r.user_name}</span>
              {r.user_email && <span className="block truncate text-xs text-muted-foreground">{r.user_email}</span>}
            </span>
            <span className="flex gap-2">
              <Button size="sm" disabled={busy} onClick={() => answer(approve, r, 'Pessoa na equipe. Agora diga o que ela pode fazer.')}>Aceitar</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => answer(reject, r, 'Pedido recusado.')}>Recusar</Button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
