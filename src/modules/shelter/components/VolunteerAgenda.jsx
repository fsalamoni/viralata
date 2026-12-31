import { CalendarCheck, FileDown } from 'lucide-react';
import { toast } from 'sonner';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { formatExhibitionDateTime } from '@/modules/shelter/domain/operational/exhibition';
import { forgottenExitAt, isForgotten } from '@/modules/shelter/domain/operational/volunteerPresence';
import { VOLUNTEER_PARTICIPATION_ROLE_LABELS } from '@/modules/shelter/domain/operational/volunteerProfile';
import { useMyCheckInOut, useMyParticipations } from '@/modules/shelter/hooks/useVolunteerShifts';
import { downloadVolunteerHours } from '@/modules/shelter/services/volunteerHoursPdf';
import { ForgottenExit } from './ForgottenExit';
import { run } from './operations/shared';

const MAX_VISIBLE = 5;

/** Participações da pessoa: o que falta marcar primeiro, depois o histórico. */
export function VolunteerAgenda({ actor, shelterNames }) {
  const { data: participations = [], isLoading, isError, refetch } = useMyParticipations(actor.uid);
  const check = useMyCheckInOut();
  const hoursPdf = useFeatureFlag(SHELTER_FEATURE_FLAG.VOLUNTEER_HOURS_PDF_V1);

  if (isLoading) return <Skeleton className="h-24 w-full rounded-2xl" />;
  if (isError) return <ErrorState title="Não foi possível carregar sua agenda" onRetry={refetch} />;
  if (participations.length === 0) {
    return (
      <EmptyState
        icon={CalendarCheck}
        title="Nenhuma participação marcada"
        description="Escolha uma escala abaixo. Ela aparece aqui para você marcar a chegada e a saída."
      />
    );
  }

  const pending = participations.filter((p) => !p.check_out).reverse();
  const done = participations.filter((p) => p.check_out);
  const hours = done.reduce((sum, p) => sum + (p.hours_logged || 0), 0);

  const handleCheck = async (participation, action, hhmm) => {
    try {
      const at = hhmm === undefined ? undefined : forgottenExitAt(participation.check_in, hhmm);
      await check.mutateAsync({ participation, action, at, actor });
      toast.success(action === 'check_in' ? 'Chegada registrada.' : 'Saída registrada. Obrigado pela ajuda!');
    } catch (err) {
      toast.error(err?.message || 'Não foi possível registrar. Tente de novo.');
    }
  };

  return (
    <div className="space-y-3">
      {done.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {done.length === 1 ? '1 participação concluída' : `${done.length} participações concluídas`}
            {hours > 0 && `, ${hours.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h de ajuda`}
          </p>
          {hoursPdf && hours > 0 && (
            <Button size="sm" variant="outline" onClick={() => run({ mutateAsync: downloadVolunteerHours }, { name: actor.name, participations, shelterNames }, 'Declaração baixada. Peça a assinatura do abrigo.')}>
              <FileDown className="mr-1.5 h-4 w-4" aria-hidden="true" /> Declaração de horas
            </Button>
          )}
        </div>
      )}
      <ul className="space-y-3">
      {[...pending, ...done].slice(0, Math.max(MAX_VISIBLE, pending.length)).map((p) => (
        <li
          key={`${p.shelter_club_id}/${p.id}`}
          className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <p className="font-semibold text-foreground">{p.event_label}</p>
            <p className="text-sm text-muted-foreground">
              {[
                shelterNames.get(p.shelter_club_id),
                formatExhibitionDateTime(p.event_date),
                p.role !== 'outro' && VOLUNTEER_PARTICIPATION_ROLE_LABELS[p.role],
              ].filter(Boolean).join(' · ')}
            </p>
          </div>
          {p.check_out ? (
            <p className="text-sm font-medium text-accent">
              Concluída, {Number(p.hours_logged || 0).toLocaleString('pt-BR')} h
            </p>
          ) : isForgotten(p) ? (
            <ForgottenExit busy={check.isPending} onSave={(hhmm) => handleCheck(p, 'check_out', hhmm)} />
          ) : (
            <Button
              variant={p.check_in ? 'default' : 'outline'}
              disabled={check.isPending}
              onClick={() => handleCheck(p, p.check_in ? 'check_out' : 'check_in')}
            >
              {p.check_in ? 'Marcar saída' : 'Marcar chegada'}
            </Button>
          )}
        </li>
      ))}
      </ul>
    </div>
  );
}
