/**
 * Participações dos voluntários do abrigo: quem vai, quem chegou, quanto tempo
 * ajudou. Com `exhibitionId`, mostra só as de uma feira.
 */
import { CalendarDays, Trash2, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/use-toast';
import {
  VOLUNTEER_PARTICIPATION_ROLE_LABELS,
  VOLUNTEER_PARTICIPATION_EVENT_TYPE_LABELS,
  isParticipationInProgress,
  isParticipationCompleted,
} from '@/modules/shelter/domain/operational/volunteerProfile';
import {
  useParticipations,
  useCheckInOut,
  useDeleteParticipation,
} from '@/modules/shelter/hooks/useVolunteerParticipations';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { forgottenExitAt, isForgotten } from '@/modules/shelter/domain/operational/volunteerPresence';
import { ForgottenExit } from './ForgottenExit';

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

/** Hora do servidor, quando a própria pessoa registrou uma chegada em outro momento. */
function lateRecord(p) {
  const saved = p.created_by === p.volunteer_uid && p.check_in && p.event_type === 'shelter_visit' && p.created_at?.toDate?.();
  return saved && Math.abs(saved - new Date(p.check_in)) > 10 * 60_000 ? formatDate(saved) : null;
}

const formatHours = (hours) => `${Number(hours || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`;

export function ParticipationsList({ shelterClubId, exhibitionId, actor, canManage = false }) {
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEER_PROFILE_V1);
  const { data: participations = [], isLoading, isError, refetch } = useParticipations(shelterClubId, { exhibitionId });
  const checkMutation = useCheckInOut(shelterClubId);
  const deleteMutation = useDeleteParticipation(shelterClubId);
  const { toast } = useToast();
  const busy = checkMutation.isPending || deleteMutation.isPending;

  if (!enabled) return null;
  if (isLoading) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Carregando participações">
        <Skeleton className="h-14 w-full rounded-lg" />
        <Skeleton className="h-14 w-full rounded-lg" />
      </div>
    );
  }
  if (isError) {
    return (
      <p className="text-sm text-muted-foreground">
        Não foi possível carregar as participações.{' '}
        <button type="button" className="underline" onClick={() => refetch()}>Tentar de novo</button>
      </p>
    );
  }
  if (participations.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title={exhibitionId ? 'Ninguém confirmado ainda' : 'Nenhuma participação registrada'}
        description={exhibitionId
          ? 'Quem entrar em uma escala desta feira aparece aqui.'
          : 'Quem entrar em uma escala aparece aqui. Você também pode registrar uma ajuda que já aconteceu.'}
      />
    );
  }

  const totalHours = participations.reduce((sum, p) => sum + (p.hours_logged || 0), 0);
  const inProgress = participations.filter(isParticipationInProgress).length;

  const run = async (promise, success) => {
    try {
      await promise;
      toast({ title: success });
    } catch (err) {
      toast({ title: 'Não foi possível salvar', description: String(err?.message || err), variant: 'destructive' });
    }
  };

  const handleDelete = async (p) => {
    const ok = await confirmDialog({
      title: `Remover a participação de ${p.volunteer_name}?`,
      description: p.shift_id ? 'A vaga na escala volta a ficar aberta.' : undefined,
      confirmLabel: 'Remover',
    });
    if (ok) await run(deleteMutation.mutateAsync({ participationId: p.id, actor }), 'Participação removida.');
  };

  return (
    <section className="arena-section-card">
      <div className="arena-section-card-header">
        <h2 className="arena-section-card-title flex flex-wrap items-center gap-2">
          {exhibitionId ? 'Voluntários confirmados' : 'Participações'} ({participations.length})
          {totalHours > 0 && <Badge variant="secondary">{formatHours(totalHours)} no total</Badge>}
          {inProgress > 0 && <Badge variant="secondary">{inProgress} em ação agora</Badge>}
        </h2>
      </div>
      <div className="arena-section-card-body">
        <ul className="space-y-3">
          {participations.map((p) => {
            const done = isParticipationCompleted(p);
            return (
              <li
                key={p.id}
                className="flex flex-col gap-3 rounded-2xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm">{p.volunteer_name}</strong>
                    <Badge variant="outline">{VOLUNTEER_PARTICIPATION_ROLE_LABELS[p.role] || p.role}</Badge>
                    {!exhibitionId && (
                      <Badge variant="outline">{VOLUNTEER_PARTICIPATION_EVENT_TYPE_LABELS[p.event_type]}</Badge>
                    )}
                    {isParticipationInProgress(p) && <Badge className="bg-primary/10 text-primary">Em ação</Badge>}
                    {done && <Badge className="bg-accent/10 text-accent">Concluída, {formatHours(p.hours_logged)}</Badge>}
                  </div>
                  <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {[!exhibitionId && p.event_label, formatDate(p.event_date)].filter(Boolean).join(' · ')}
                  </p>
                  {p.check_in && (
                    <p className="text-xs text-muted-foreground">
                      Chegou {formatDate(p.check_in)}{p.check_out && `, saiu ${formatDate(p.check_out)}`}
                      {lateRecord(p) && `. Registrado em ${lateRecord(p)}`}
                    </p>
                  )}
                  {p.notes && <p className="text-xs text-muted-foreground">{p.notes}</p>}
                </div>
                {canManage && (
                  <div className="flex shrink-0 items-center gap-2">
                    {isForgotten(p) && (
                      <ForgottenExit
                        label="A que horas saiu?"
                        busy={busy}
                        onSave={(hhmm) => run((async () => checkMutation.mutateAsync({
                          participationId: p.id,
                          input: { action: 'check_out', at: forgottenExitAt(p.check_in, hhmm) },
                          actor,
                        }))(), 'Saída registrada.')}
                      />
                    )}
                    {!done && !isForgotten(p) && (
                      <Button
                        size="sm"
                        variant={p.check_in ? 'default' : 'outline'}
                        disabled={busy}
                        onClick={() => run(
                          checkMutation.mutateAsync({
                            participationId: p.id,
                            input: { action: p.check_in ? 'check_out' : 'check_in' },
                            actor,
                          }),
                          p.check_in ? 'Saída registrada.' : 'Chegada registrada.',
                        )}
                      >
                        {p.check_in ? 'Marcar saída' : 'Marcar chegada'}
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-destructive"
                      disabled={busy}
                      aria-label={`Remover a participação de ${p.volunteer_name}`}
                      onClick={() => handleDelete(p)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
