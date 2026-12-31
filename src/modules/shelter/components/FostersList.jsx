/**
 * @fileoverview FostersList: acolhimentos do abrigo em lar temporário.
 * Propor, prorrogar, finalizar e cancelar; quem aceita ou recusa é a pessoa,
 * em /perfil#lares-temporarios.
 *
 * Feature flag: `shelter_foster`.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarRange, Home, PawPrint, Plus, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/use-toast';
import { useClub } from '@/modules/organizations/hooks/useClubs';
import {
  FOSTER_LIVE_STATUSES,
  FOSTER_STATUS_LABELS,
  isFosterNearEnd,
  isFosterOverdue,
} from '@/modules/shelter/domain/operational/foster';
import {
  useCancelFoster, useEndFoster, useExtendFoster, useFosterPeople, useFosters,
} from '@/modules/shelter/hooks/useFosters';
import FosterActionDialog from '@/modules/shelter/components/FosterActionDialog';
import ProposeFosterDialog from '@/modules/shelter/components/ProposeFosterDialog';

const day = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : 'sem data');

export function FosterStatusBadge({ status }) {
  const tone = {
    pending: 'bg-primary/10 text-primary',
    active: 'bg-accent/10 text-accent',
    extended: 'bg-accent/10 text-accent',
  }[status] || 'bg-muted text-muted-foreground';
  return <Badge variant="outline" className={`border-transparent ${tone}`}>{FOSTER_STATUS_LABELS[status] || status}</Badge>;
}

function PlacementItem({ placement: f, canManage, onAction }) {
  const running = f.status === 'active' || f.status === 'extended';
  const overdue = running && isFosterOverdue(f.end_date);
  const nearEnd = running && !overdue && isFosterNearEnd(f.end_date);
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-start">
      {f.pet_photo_url
        ? <img src={f.pet_photo_url} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" loading="lazy" />
        : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-muted"><PawPrint className="h-6 w-6 text-muted-foreground" aria-hidden="true" /></span>}
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Link to={`/pet/${f.pet_id}`} className="font-semibold text-foreground hover:underline">{f.pet_name || 'Ver pet'}</Link>
          <FosterStatusBadge status={f.status} />
          {(overdue || nearEnd) && (
            <Badge variant="outline" className={overdue ? 'border-destructive/40 text-destructive' : 'border-primary/40 text-primary'}>
              <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" /> {overdue ? 'Prazo vencido' : 'Termina em até 7 dias'}
            </Badge>
          )}
        </div>
        <p className="flex items-center gap-1.5 text-muted-foreground">
          <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {f.foster_profile_snapshot?.full_name || 'Pessoa voluntária'}
        </p>
        <p className="flex items-center gap-1.5 text-muted-foreground">
          <CalendarRange className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {day(f.start_date)} a {day(f.end_date)}{f.original_end_date ? ` (antes, ${day(f.original_end_date)})` : ''}
        </p>
        {f.foster_profile_snapshot?.terms_accepted_at && (
          <p className="text-xs text-muted-foreground">Termo aceito em {day(f.foster_profile_snapshot.terms_accepted_at)}.</p>
        )}
        {f.ended_reason && <p className="text-xs text-muted-foreground">Motivo: {f.ended_reason}</p>}
      </div>
      {canManage && (running || f.status === 'pending') && (
        <div className="flex flex-wrap gap-2 sm:flex-col">
          {running ? (
            <>
              <Button size="sm" variant="outline" onClick={() => onAction('extend', f)}>Prorrogar</Button>
              <Button size="sm" onClick={() => onAction('end', f)}>Finalizar</Button>
            </>
          ) : (
            <Button size="sm" variant="outline" onClick={() => onAction('cancel', f)}>Cancelar proposta</Button>
          )}
        </div>
      )}
    </li>
  );
}

export function FostersList({ shelterClubId, actor, canAbriho: canManage = false }) {
  const { toast } = useToast();
  const { data: placements = [], isLoading, isError, refetch } = useFosters(shelterClubId);
  const { data: club } = useClub(shelterClubId);
  const { people } = useFosterPeople(shelterClubId);
  const extend = useExtendFoster(shelterClubId);
  const end = useEndFoster(shelterClubId);
  const cancel = useCancelFoster();
  const [proposing, setProposing] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [target, setTarget] = useState(null); // { action, placement }

  const live = placements.filter((p) => FOSTER_LIVE_STATUSES.includes(p.status));
  const past = placements.filter((p) => !FOSTER_LIVE_STATUSES.includes(p.status));

  // O diálogo mostra o erro e continua aberto quando a gravação falha.
  const handleAction = async (result) => {
    const base = { fosterId: target.placement.id, actor };
    if (target.action === 'extend') {
      await extend.mutateAsync({ ...base, extension: result });
      toast.success('Prazo prorrogado.');
    } else if (target.action === 'end') {
      await end.mutateAsync({ ...base, endData: result });
      toast.success('Lar temporário finalizado.');
    } else {
      await cancel.mutateAsync({ ...base, shelterClubId, reason: result.reason });
      toast.success('Proposta cancelada.');
    }
  };

  const proposeButton = canManage && (
    <Button onClick={() => setProposing(true)}>
      <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Propor lar temporário
    </Button>
  );
  const renderItems = (items) => (
    <ul className="space-y-3">
      {items.map((f) => (
        <PlacementItem key={f.id} placement={f} canManage={canManage} onAction={(action, placement) => setTarget({ action, placement })} />
      ))}
    </ul>
  );

  return (
    <section className="arena-section-card">
      <div className="arena-section-card-header flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="arena-section-card-title">Pets em lar temporário</h3>
          <p className="arena-section-card-description">Escolha o pet e a pessoa. Ela recebe um aviso e responde.</p>
        </div>
        {live.length > 0 && proposeButton}
      </div>
      <div className="arena-section-card-body space-y-4">
        {isLoading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Carregando lares temporários">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : isError ? (
          <p className="text-sm text-muted-foreground">
            Não foi possível carregar.{' '}
            <button type="button" className="underline" onClick={() => refetch()}>Tentar de novo</button>
          </p>
        ) : live.length === 0 ? (
          <EmptyState icon={Home} title="Nenhum pet em lar temporário agora" action={proposeButton || undefined} />
        ) : renderItems(live)}

        {past.length > 0 && (
          <>
            <Button variant="ghost" size="sm" aria-expanded={showPast} onClick={() => setShowPast((v) => !v)}>
              {showPast ? 'Esconder encerrados' : `Ver encerrados (${past.length})`}
            </Button>
            {showPast && renderItems(past)}
          </>
        )}
      </div>

      {proposing && (
        <ProposeFosterDialog
          shelterClubId={shelterClubId}
          shelterName={club?.name}
          people={people}
          placements={placements}
          actor={actor}
          onClose={() => setProposing(false)}
        />
      )}
      <FosterActionDialog
        open={Boolean(target)}
        onOpenChange={(open) => { if (!open) setTarget(null); }}
        action={target?.action}
        foster={target?.placement}
        currentEndDate={target?.placement.end_date}
        submitting={extend.isPending || end.isPending || cancel.isPending}
        onSubmit={handleAction}
      />
    </section>
  );
}

export default FostersList;
