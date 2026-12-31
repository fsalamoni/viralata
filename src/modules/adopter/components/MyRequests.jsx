/** Pedidos de adoção da pessoa, a abrigos e a tutores, com o próximo passo de cada um. */
import { Link } from 'react-router-dom';
import { Heart, PawPrint, X } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { parseTimestamp } from '@/core/utils/timestamp';
import { petDisplayName, petPhotoUrl, petSummaryLine } from '@/modules/pets/domain/petSummary';
import { useDeleteInterest } from '@/modules/pets/hooks/usePets';
import { QueryState } from '@/modules/shelter/components/operations/shared';

function RequestRow({ request }) {
  const remove = useDeleteInterest();
  const { pet, state } = request;
  const name = petDisplayName(pet, request.pet_name || 'Pet');
  const photo = petPhotoUrl(pet);
  const sentAt = parseTimestamp(request.created_at);
  const isShelter = request.kind === 'shelter';
  // Pedido a abrigo abre o pedido; a tutor, a página do pet. Pet fora do ar não abre nada.
  const to = isShelter ? `/adocoes/${request.shelter_club_id}/${request.id}` : pet !== null && `/pet/${request.pet_id}`;

  const handleRemove = async () => {
    const ok = await confirmDialog({
      title: `Tirar ${name} da sua lista?`,
      description: 'O responsável deixa de ver você entre os interessados.',
      confirmLabel: 'Tirar da lista',
    });
    if (!ok) return;
    try {
      await remove.mutateAsync(request.pet_id);
      toast.success(`${name} saiu da sua lista.`);
    } catch {
      toast.error('Não foi possível tirar da lista. Tente de novo.');
    }
  };

  return (
    <li className="relative flex gap-3 rounded-2xl border border-border bg-card p-3 transition-colors focus-within:border-primary/50 hover:border-primary/50 sm:gap-4 sm:p-4">
      {photo
        ? <img src={photo} alt="" loading="lazy" className={`h-20 w-20 shrink-0 rounded-xl object-cover ${state.closed ? 'opacity-60 grayscale' : ''}`} />
        : <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-muted"><PawPrint className="h-7 w-7 text-muted-foreground" aria-hidden="true" /></span>}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pr-8">
          <h3 className="font-bold text-foreground">
            {to ? <Link to={to} className="after:absolute after:inset-0">{name}</Link> : name}
          </h3>
          <Badge variant={state.tone}>{state.label}</Badge>
        </div>
        {state.detail && <p className="mt-1 text-sm text-foreground">{state.detail}</p>}
        <p className="mt-0.5 text-sm text-muted-foreground">
          {[petSummaryLine(pet), sentAt && sentAt.toLocaleDateString('pt-BR')].filter(Boolean).join(' · ')}
        </p>
        {state.action === 'chat' && (
          <Button asChild size="sm" className="relative mt-2"><Link to={`/chat?pet=${request.pet_id}`}>Abrir conversa</Link></Button>
        )}
        {state.action === 'adopt' && pet && (
          <Button asChild size="sm" className="relative mt-2"><Link to={`/quero-adotar/${request.pet_id}`}>Quero adotar</Link></Button>
        )}
      </div>
      {!isShelter && (
        <Button
          variant="ghost" size="icon" onClick={handleRemove} disabled={remove.isPending}
          aria-label={`Tirar ${name} da lista`} className="absolute right-1 top-1 text-muted-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}
    </li>
  );
}

export function MyRequests({ requests, queries }) {
  const open = requests.filter((r) => !r.state.closed);
  const closed = requests.filter((r) => r.state.closed);
  const list = (items) => <ul className="space-y-3">{items.map((r) => <RequestRow key={`${r.kind}-${r.id}`} request={r} />)}</ul>;

  return (
    <QueryState queries={queries} what="seus pedidos">
      {() => (
        <div className="space-y-3">
          {open.length === 0 && (
            <EmptyState
              icon={Heart}
              title="Nenhum pedido em andamento"
              description="Abra a página de um pet e toque em “Quero adotar”. A resposta aparece aqui."
              action={<Button asChild><Link to="/feed">Ver pets para adoção</Link></Button>}
            />
          )}
          {open.length > 0 && list(open)}
          {closed.length > 0 && (
            <details className="rounded-2xl border border-border p-4">
              <summary className="cursor-pointer text-sm font-semibold">Pedidos encerrados ({closed.length})</summary>
              <div className="mt-3">{list(closed)}</div>
            </details>
          )}
        </div>
      )}
    </QueryState>
  );
}
