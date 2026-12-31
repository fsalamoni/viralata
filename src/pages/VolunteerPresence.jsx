/**
 * Tela aberta pelo QR do abrigo (/voluntarios/presenca/:clubId): o voluntário
 * registra a chegada e a saída com um toque. A rota já exige login.
 */
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, HeartHandshake, LogIn, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useClub } from '@/modules/organizations/hooks/useClubs';
import { ForgottenExit } from '@/modules/shelter/components/ForgottenExit';
import { QueryState, run } from '@/modules/shelter/components/operations/shared';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { forgottenExitAt, presenceState } from '@/modules/shelter/domain/operational/volunteerPresence';
import { canVolunteerParticipate } from '@/modules/shelter/domain/operational/volunteerProfile';
import { useParticipations } from '@/modules/shelter/hooks/useVolunteerParticipations';
import { useUserVolunteerRosters } from '@/modules/shelter/hooks/useVolunteerProfile';
import { useCheckInVisit, useMyCheckInOut } from '@/modules/shelter/hooks/useVolunteerShifts';

const time = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const day = (iso) => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const card = 'space-y-4 rounded-2xl border border-border bg-card p-5';

function Presence({ clubId, actor, participations }) {
  const visit = useCheckInVisit();
  const check = useMyCheckInOut();
  const busy = visit.isPending || check.isPending;
  const { forgotten, current, expected, hoursToday } = presenceState(participations);

  const register = (participation, action, at) => run(
    check,
    { participation, action, at, actor },
    action === 'check_in' ? 'Chegada registrada. Bom trabalho!' : 'Saída registrada. Obrigado pela ajuda!',
  );
  const saveForgotten = (hhmm) => run({
    mutateAsync: async () => check.mutateAsync({
      participation: forgotten, action: 'check_out', at: forgottenExitAt(forgotten.check_in, hhmm), actor,
    }),
  }, undefined, 'Saída registrada.');

  if (forgotten) {
    return (
      <div className={card}>
        <div>
          <h2 className="text-lg font-bold text-foreground">Faltou registrar uma saída</h2>
          <p className="text-sm text-muted-foreground">
            Você chegou {day(forgotten.check_in)}, às {time(forgotten.check_in)}.
          </p>
        </div>
        <ForgottenExit key={forgotten.id} busy={busy} onSave={saveForgotten} />
      </div>
    );
  }

  if (current) {
    return (
      <div className={`${card} text-center`}>
        <CheckCircle2 className="mx-auto h-10 w-10 text-accent" aria-hidden="true" />
        <div>
          <h2 className="text-lg font-bold text-foreground">Você chegou às {time(current.check_in)}</h2>
          <p className="text-sm text-muted-foreground">{current.event_label}. Na hora de ir embora, abra esta tela de novo.</p>
        </div>
        <Button size="lg" className="w-full" disabled={busy} onClick={() => register(current, 'check_out')}>
          <LogOut className="mr-2 h-5 w-5" aria-hidden="true" /> Estou indo embora
        </Button>
      </div>
    );
  }

  return (
    <div className={card}>
      {hoursToday > 0 && (
        <p className="flex items-center gap-2 text-sm font-medium text-accent">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          Você já ajudou {hoursToday.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h hoje. Obrigado!
        </p>
      )}
      {expected.map((p) => (
        <Button
          key={p.id}
          size="lg"
          className="h-auto min-h-12 w-full whitespace-normal"
          disabled={busy}
          onClick={() => register(p, 'check_in')}
        >
          <LogIn className="mr-2 h-5 w-5 shrink-0" aria-hidden="true" /> Cheguei: {p.event_label}, {time(p.event_date)}
        </Button>
      ))}
      <Button
        size="lg"
        variant={expected.length || hoursToday ? 'outline' : 'default'}
        className="w-full"
        disabled={busy}
        onClick={() => run(visit, { clubId, actor }, 'Chegada registrada. Bom trabalho!')}
      >
        <LogIn className="mr-2 h-5 w-5" aria-hidden="true" />
        {expected.length ? 'Vim ajudar em outra coisa' : 'Cheguei para ajudar'}
      </Button>
    </div>
  );
}

export default function VolunteerPresence() {
  const { clubId } = useParams();
  const { user, userProfile } = useAuth();
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_QR_CHECKIN_V1);
  const club = useClub(clubId);
  const rosters = useUserVolunteerRosters(user?.uid);
  const participations = useParticipations(clubId, { volunteerUid: user?.uid });

  const roster = rosters.data?.find((r) => r.shelter_club_id === clubId && r.status !== 'left');

  return (
    <div className="mx-auto max-w-md space-y-5 px-4 py-8 pb-12">
      <header className="text-center">
        <p className="text-sm font-medium text-muted-foreground">Presença de voluntários</p>
        <h1 className="text-2xl font-bold text-foreground">{club.data?.name || 'Abrigo'}</h1>
      </header>
      {!enabled ? (
        <EmptyState icon={HeartHandshake} title="Registro por QR indisponível" description="Avise a equipe do abrigo que você chegou." />
      ) : (
        <QueryState queries={[rosters, participations]} what="sua presença">
          {() => {
            if (!roster) {
              return (
                <EmptyState
                  icon={HeartHandshake}
                  title="Você ainda não é voluntário aqui"
                  description="Faça a inscrição e escolha este abrigo. Leva poucos minutos."
                  action={<Button asChild><Link to="/voluntarios/seja">Quero ser voluntário</Link></Button>}
                />
              );
            }
            if (!canVolunteerParticipate(roster)) {
              return (
                <EmptyState
                  icon={HeartHandshake}
                  title="Sua inscrição ainda não está liberada"
                  description="Fale com a equipe do abrigo para liberar sua participação."
                />
              );
            }
            return (
              <Presence
                clubId={clubId}
                participations={participations.data}
                actor={{ uid: user.uid, name: roster.volunteer_name || userProfile?.full_name }}
              />
            );
          }}
        </QueryState>
      )}
      <p className="text-center text-sm">
        <Link to="/perfil/voluntario" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">Ver minha agenda</Link>
      </p>
    </div>
  );
}
