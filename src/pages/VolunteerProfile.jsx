/**
 * Página do voluntário (/perfil/voluntario): o que ele tem marcado, as escalas
 * abertas, as tarefas, os abrigos em que atua e o próprio perfil.
 * A rota já exige login (ProtectedRoute).
 */
import { useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Building2, ChevronRight, Heart, HeartHandshake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import PageHero from '@/components/PageHero';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useClubs } from '@/modules/organizations/hooks/useClubs';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { useUserVolunteerRosters, useVolunteerProfile } from '@/modules/shelter/hooks/useVolunteerProfile';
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

export default function VolunteerProfile() {
  const { user, userProfile } = useAuth();
  const { hash } = useLocation();
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEER_PROFILE_V1);
  const { data: profile, isLoading: profileLoading } = useVolunteerProfile(user?.uid);
  const { data: allRosters = [], isLoading: rostersLoading } = useUserVolunteerRosters(user?.uid);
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

  const isVolunteer = rosters.length > 0;
  const actor = {
    uid: user.uid,
    email: user.email,
    name: profile?.signature_text || userProfile?.full_name || user.displayName,
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 pb-12 sm:px-6" data-testid="volunteer-profile-page">
      <PageHero
        icon={Heart}
        title={isVolunteer ? 'Seu voluntariado' : 'Seja voluntário'}
        subtitle={isVolunteer
          ? 'Sua agenda, as escalas abertas e suas tarefas nos abrigos.'
          : 'Escolha um abrigo e diga como quer ajudar.'}
      />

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
          title={profile ? 'Falta escolher um abrigo' : 'Você ainda não se inscreveu'}
          description={profile
            ? 'Seu perfil está salvo. Escolha onde quer ajudar para ver as escalas.'
            : 'A inscrição tem termo, perfil e escolha do abrigo.'}
          action={(
            <Button asChild size="lg">
              <Link to="/voluntarios/seja">{profile ? 'Escolher abrigo' : 'Quero ser voluntário'}</Link>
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
                <li key={r.shelter_club_id}>
                  <Link
                    to={`/organizacoes/${r.shelter_club_id}`}
                    className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/50"
                  >
                    <Building2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-foreground">
                        {shelterNames.get(r.shelter_club_id) || 'Abrigo'}
                      </span>
                      <span className="block text-sm text-muted-foreground">{STATUS_LABELS[r.status]}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" size="sm">
              <Link to="/voluntarios/seja">Ajudar outro abrigo</Link>
            </Button>
          </Section>
        </>
      )}

      {enabled && profile && (
        <Section id="perfil" title="Meu perfil de voluntário">
          <VolunteerProfileForm uid={user.uid} actor={actor} existing={profile} />
        </Section>
      )}
    </div>
  );
}
