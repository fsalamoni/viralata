/**
 * @fileoverview MyFostersSection: "Meus lares temporários" em /perfil.
 * Aqui a pessoa responde às propostas dos abrigos e acompanha os acolhimentos.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarRange, Home, PawPrint } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { FOSTER_TERMS_TEXT, FOSTER_TERMS_VERSION } from '@/modules/shelter/domain/legal/fosterTerms';
import { useAcceptFoster, useCancelFoster, useMyFosters } from '@/modules/shelter/hooks/useFosters';
import SingleAcceptanceDialog from '@/modules/shelter/components/legal/SingleAcceptanceDialog';
import { FosterStatusBadge } from '@/modules/shelter/components/FostersList';

const day = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : 'sem data');

function FosterRow({ placement: p, onAccept, onDecline, busy }) {
  const pet = p.pet_name || 'este pet';
  return (
    <li
      className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center ${p.status === 'pending' ? 'border-primary/40 bg-primary/5' : 'border-border'}`}
      data-testid={`foster-placement-${p.id}`}
    >
      {p.pet_photo_url
        ? <img src={p.pet_photo_url} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" loading="lazy" />
        : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-muted"><PawPrint className="h-6 w-6 text-muted-foreground" aria-hidden="true" /></span>}
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/pet/${p.pet_id}`} className="font-semibold text-foreground hover:underline">{p.pet_name || 'Ver pet'}</Link>
          {p.status !== 'pending' && <FosterStatusBadge status={p.status} />}
        </div>
        <p className="text-muted-foreground">
          {p.status === 'pending' && 'Proposta de '}
          <Link to={`/organizacoes/${p.shelter_club_id}`} className="underline">{p.shelter_name || 'Ver abrigo'}</Link>
        </p>
        <p className="flex items-center gap-1.5 text-muted-foreground">
          <CalendarRange className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {day(p.start_date)} a {day(p.end_date)}
        </p>
      </div>
      {p.status === 'pending' && (
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => onAccept(p)} aria-label={`Aceitar acolher ${pet}`}>Aceitar</Button>
          <Button variant="outline" disabled={busy} onClick={() => onDecline(p)} aria-label={`Recusar acolher ${pet}`}>Não posso</Button>
        </div>
      )}
    </li>
  );
}

export function MyFostersSection({ userUid }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: placements = [], isLoading, isError, refetch } = useMyFosters(userUid);
  const accept = useAcceptFoster();
  const decline = useCancelFoster();
  const [accepting, setAccepting] = useState(null);

  if (!userUid) return null;
  const actor = { uid: userUid, displayName: user?.displayName };

  const handleDecline = async (p) => {
    const ok = await confirmDialog({
      title: `Avisar que não pode acolher ${p.pet_name || 'este pet'}?`,
      description: 'O abrigo é avisado e procura outra pessoa.',
      confirmLabel: 'Avisar o abrigo',
      cancelLabel: 'Voltar',
      destructive: false,
    });
    if (!ok) return;
    try {
      await decline.mutateAsync({ shelterClubId: p.shelter_club_id, fosterId: p.id, actor });
      toast.success('O abrigo foi avisado.');
    } catch (err) {
      toast.error('Não foi possível responder', { description: String(err?.message || err) });
    }
  };

  return (
    <section className="arena-section-card" data-testid="my-fosters-section">
      <div className="arena-section-card-header">
        <h3 className="arena-section-card-title flex items-center gap-2">
          <Home className="h-5 w-5 text-primary" aria-hidden="true" /> Meus lares temporários
        </h3>
      </div>
      <div className="arena-section-card-body">
        {isLoading ? (
          <Skeleton className="h-20 w-full rounded-xl" />
        ) : isError ? (
          <p className="text-sm text-muted-foreground">
            Não foi possível carregar.{' '}
            <button type="button" className="underline" onClick={() => refetch()}>Tentar de novo</button>
          </p>
        ) : placements.length === 0 ? (
          <EmptyState
            icon={Home}
            title="Você ainda não acolheu nenhum pet"
            description="As propostas dos abrigos aparecem aqui."
            action={<Button asChild><Link to="/lares-temporarios">Como ser lar temporário</Link></Button>}
          />
        ) : (
          <ul className="space-y-3">
            {placements.map((p) => (
              <FosterRow key={p.id} placement={p} onAccept={setAccepting} onDecline={handleDecline} busy={decline.isPending} />
            ))}
          </ul>
        )}
      </div>

      <SingleAcceptanceDialog
        open={Boolean(accepting)}
        onOpenChange={(open) => { if (!open) setAccepting(null); }}
        title="Termo de lar temporário"
        description={`Leia e assine para acolher ${accepting?.pet_name || 'o pet'}.`}
        documentText={FOSTER_TERMS_TEXT}
        documentVersion={FOSTER_TERMS_VERSION}
        prefillSignature={user?.displayName || ''}
        acceptButtonLabel="Assinar e aceitar"
        onAccept={async ({ signature, documentHash, documentVersion }) => {
          await accept.mutateAsync({
            shelterClubId: accepting.shelter_club_id,
            fosterId: accepting.id,
            acceptance: { terms_version: documentVersion, signature_text: signature, document_hash: documentHash },
            actor,
          });
          toast.success('Combinado!', { description: 'O abrigo foi avisado e vai falar com você sobre a entrega.' });
        }}
      />
    </section>
  );
}

export default MyFostersSection;
