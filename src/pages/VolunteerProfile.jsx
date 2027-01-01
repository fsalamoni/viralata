/**
 * Página do voluntário (/perfil/voluntario): o que ele tem marcado, as escalas
 * abertas, as tarefas, os abrigos em que atua e o próprio perfil.
 * A rota já exige login (ProtectedRoute).
 */
import { useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Building2, Heart, HeartHandshake } from 'lucide-react';
import { toast } from 'sonner';
import RoleIntro from '@/components/RoleIntro';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import PageHero from '@/components/PageHero';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useClubs } from '@/modules/organizations/hooks/useClubs';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import {
  useUpdateShelterVolunteer, useUserVolunteerRosters, useVolunteerProfile, useWithdrawVolunteerConsent,
} from '@/modules/shelter/hooks/useVolunteerProfile';
import { MyTasksSection } from '@/modules/shelter/components/MyTasksSection';
import { VolunteerAgenda } from '@/modules/shelter/components/VolunteerAgenda';
import { VolunteerProfileForm } from '@/modules/shelter/components/VolunteerProfileForm';
import { VolunteerShiftsBrowse } from '@/modules/shelter/components/VolunteerShiftsBrowse';

const STATUS_LABELS = {
  active: 'Inscrição ativa',
  paused: 'Inscrição pausada',
  blocked: 'Inscrição bloqueada pelo abrigo',
};

function Section({ id, title, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 space-y-3">
      <h2 id={`${id}-title`} className="text-lg font-bold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

const CHECK_AGENDA = 'Se tiver uma escala marcada, combine antes com o abrigo.';

/** Um abrigo em que a pessoa ajuda: ela mesma pausa, volta e sai. */
function MyShelter({ roster, name, actor }) {
  const update = useUpdateShelterVolunteer(roster.shelter_club_id);
  const setStatus = async (status, success) => {
    try {
      await update.mutateAsync({ volunteerUid: actor.uid, input: { status }, actor });
      toast.success(success);
    } catch (err) {
      toast.error(err?.message || 'Não foi possível salvar. Tente de novo.');
    }
  };
  const leave = async () => {
    const ok = await confirmDialog({
      title: `Sair do voluntariado em ${name}?`,
      description: `O abrigo é avisado. ${CHECK_AGENDA} Para voltar, é só se inscrever de novo.`,
      confirmLabel: 'Sair',
    });
    if (ok) setStatus('left', 'Você saiu. Obrigado pela ajuda!');
  };

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4">
      <Building2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 flex-1 basis-40">
        <Link to={`/organizacoes/${roster.shelter_club_id}`} className="block truncate font-semibold text-foreground hover:text-primary hover:underline">{name}</Link>
        <span className="block text-sm text-muted-foreground">{STATUS_LABELS[roster.status]}</span>
      </span>
      {roster.status !== 'blocked' && (
        <span className="flex gap-2">
          {roster.status === 'active'
            ? <Button size="sm" variant="outline" disabled={update.isPending} onClick={() => setStatus('paused', 'Inscrição pausada. As escalas deste abrigo somem até você voltar.')}>Pausar</Button>
            : <Button size="sm" disabled={update.isPending} onClick={() => setStatus('active', 'Que bom ter você de volta!')}>Voltar a ajudar</Button>}
          <Button size="sm" variant="ghost" disabled={update.isPending} onClick={leave}>Sair</Button>
        </span>
      )}
    </li>
  );
}

/** Sai de todos os abrigos e desfaz o aceite do termo. */
function EndVolunteering({ actor }) {
  const withdraw = useWithdrawVolunteerConsent(actor.uid);
  const end = async () => {
    const ok = await confirmDialog({
      title: 'Encerrar seu voluntariado?',
      description: `Você sai de todos os abrigos e o aceite do termo deixa de valer. ${CHECK_AGENDA} Para voltar, é só se inscrever de novo.`,
      confirmLabel: 'Encerrar',
    });
    if (!ok) return;
    try {
      await withdraw.mutateAsync({ input: { scope: 'all' }, actor });
      toast.success('Voluntariado encerrado. Obrigado por toda a ajuda!');
    } catch (err) {
      toast.error(err?.message || 'Não foi possível encerrar. Tente de novo.');
    }
  };
  return (
    <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={withdraw.isPending} onClick={end}>
      Encerrar meu voluntariado
    </Button>
  );
}

export default function VolunteerProfile() {
  const { user, userProfile } = useAuth();
  const { hash } = useLocation();
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEER_PROFILE_V1);
  const { data: profile, isLoading: profileLoading } = useVolunteerProfile(user?.uid);
  const { data: allRosters = [], isLoading: rostersLoading, isError, refetch } = useUserVolunteerRosters(user?.uid);
  const { data: clubs = [] } = useClubs();

  const shelterNames = useMemo(() => new Map(clubs.map((c) => [c.id, c.name])), [clubs]);
  const rosters = allRosters.filter((r) => r.status !== 'left');
  const activeClubIds = rosters.filter((r) => r.status === 'active').map((r) => r.shelter_club_id);

  // As seções só existem depois de carregar; o menu do voluntário usa #shifts e #tasks.
  const isLoading = !user || profileLoading || rostersLoading;
  useEffect(() => {
    if (!isLoading && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash, isLoading]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-6" aria-busy="true">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>
    );
  }

  // Sem isto, quem já é voluntário leria "Você ainda não se inscreveu".
  if (isError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <ErrorState title="Não foi possível carregar seu voluntariado" onRetry={refetch} />
      </div>
    );
  }

  const isVolunteer = rosters.length > 0;
  // Quem encerrou o voluntariado volta ao começo: precisa aceitar o termo de novo.
  const signedUp = Boolean(profile && !profile.consent_withdrawn_at);
  const actor = {
    uid: user.uid,
    email: user.email,
    name: profile?.signature_text || userProfile?.full_name || user.displayName,
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 pb-12 sm:px-6" data-testid="volunteer-profile-page">
      <PageHero
        title={isVolunteer ? 'Seu voluntariado' : 'Seja voluntário'}
        description={isVolunteer
          ? 'Sua agenda, as escalas abertas e suas tarefas nos abrigos.'
          : 'Escolha um abrigo e diga como quer ajudar.'}
      />
      {enabled && isVolunteer && <RoleIntro id="voluntario" />}

      {!enabled && (
        <EmptyState
          icon={Heart}
          title="Voluntariado indisponível no momento"
          description="Volte em alguns dias."
          action={<Button asChild variant="outline"><Link to="/perfil">Ir para o perfil</Link></Button>}
        />
      )}

      {enabled && !isVolunteer && (
        <EmptyState
          icon={HeartHandshake}
          title={signedUp ? 'Falta escolher um abrigo' : 'Você ainda não se inscreveu'}
          description={signedUp
            ? 'Seu perfil está salvo. Escolha onde quer ajudar para ver as escalas.'
            : 'A inscrição tem termo, perfil e escolha do abrigo.'}
          action={(
            <Button asChild size="lg">
              <Link to="/voluntarios/seja">{signedUp ? 'Escolher abrigo' : 'Quero ser voluntário'}</Link>
            </Button>
          )}
        />
      )}

      {enabled && isVolunteer && (
        <>
          <Section id="agenda" title="Minha agenda">
            <VolunteerAgenda actor={actor} shelterNames={shelterNames} />
          </Section>

          <Section id="shifts" title="Escalas abertas">
            <VolunteerShiftsBrowse actor={actor} clubIds={activeClubIds} shelterNames={shelterNames} />
          </Section>

          <div id="tasks" className="scroll-mt-24">
            <MyTasksSection userUid={user.uid} />
          </div>

          <Section id="shelters" title="Abrigos onde atuo">
            <ul className="space-y-2">
              {rosters.map((r) => (
                <MyShelter key={r.shelter_club_id} roster={r} name={shelterNames.get(r.shelter_club_id) || 'Abrigo'} actor={actor} />
              ))}
            </ul>
            <Button asChild variant="outline" size="sm">
              <Link to="/voluntarios/seja">Ajudar outro abrigo</Link>
            </Button>
          </Section>
        </>
      )}

      {enabled && signedUp && (
        <Section id="perfil" title="Meu perfil de voluntário">
          <VolunteerProfileForm uid={user.uid} actor={actor} existing={profile} />
          <EndVolunteering actor={actor} />
        </Section>
      )}
    </div>
  );
}
