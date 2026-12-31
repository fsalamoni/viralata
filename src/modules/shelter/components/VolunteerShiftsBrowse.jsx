import { Calendar, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { SHIFT_ROLE_LABELS, formatExhibitionDateTime } from '@/modules/shelter/domain/operational/exhibition';
import { shiftParticipationId } from '@/modules/shelter/services/volunteerShiftService';
import {
  useJoinShift, useLeaveShift, useMyParticipations, useUpcomingShifts,
} from '@/modules/shelter/hooks/useVolunteerShifts';

/** Escalas de feira abertas nos abrigos em que a pessoa é voluntária. */
export function VolunteerShiftsBrowse({ actor, clubIds, shelterNames }) {
  const { data: shifts = [], isLoading, isError, refetch } = useUpcomingShifts(clubIds);
  const { data: participations = [] } = useMyParticipations(actor.uid);
  const join = useJoinShift();
  const leave = useLeaveShift();
  const busy = join.isPending || leave.isPending;

  if (isLoading) return <Skeleton className="h-24 w-full rounded-2xl" />;
  if (isError) {
    return (
      <EmptyState
        icon={Calendar}
        title="Não foi possível carregar as escalas"
        description="Verifique sua conexão e tente de novo."
        action={<Button variant="outline" onClick={() => refetch()}>Tentar de novo</Button>}
      />
    );
  }

  const joinedIds = new Set(participations.map((p) => p.id));
  const isJoined = (s) => joinedIds.has(shiftParticipationId(s.id, actor.uid));
  const visible = shifts.filter((s) => isJoined(s) || s.slots_filled < s.slots_total);
  if (visible.length === 0) {
    return (
      <EmptyState
        icon={Calendar}
        title="Nenhuma escala aberta agora"
        description={clubIds.length
          ? 'Quando um abrigo em que você atua marcar uma feira, as vagas aparecem aqui.'
          : 'Inscreva-se em um abrigo para ver as vagas das próximas feiras.'}
      />
    );
  }

  const run = async (mutation, input, success) => {
    try {
      await mutation.mutateAsync(input);
      toast.success(success);
    } catch (err) {
      toast.error(err?.code === 'permission-denied'
        ? 'A vaga acabou de ser preenchida ou sua inscrição no abrigo não está ativa.'
        : err?.message || 'Não foi possível concluir. Tente de novo.');
      refetch();
    }
  };

  return (
    <ul className="space-y-3">
      {visible.map((s) => {
        const joined = isJoined(s);
        const left = s.slots_total - s.slots_filled;
        return (
          <li
            key={s.id}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-1">
              <p className="font-semibold text-foreground">{s.exhibition_title || 'Feira de adoção'}</p>
              <p className="text-sm text-muted-foreground">
                {[shelterNames.get(s.shelter_club_id), formatExhibitionDateTime(s.start_at)].filter(Boolean).join(' · ')}
              </p>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">{SHIFT_ROLE_LABELS[s.role] || s.role}</Badge>
                {joined ? (
                  <Badge className="bg-accent/10 text-accent">
                    <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" /> Você está nesta escala
                  </Badge>
                ) : (
                  <Badge variant="outline">{left === 1 ? '1 vaga' : `${left} vagas`}</Badge>
                )}
              </div>
              {s.notes && <p className="text-sm text-muted-foreground">{s.notes}</p>}
            </div>
            {joined ? (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => run(leave, { shift: s, actor }, 'Você saiu da escala.')}
              >
                Sair da escala
              </Button>
            ) : (
              <Button
                disabled={busy}
                onClick={() => run(join, { shift: s, actor }, 'Presença confirmada. O abrigo já vê seu nome na escala.')}
              >
                Quero participar
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
