/**
 * Painel do abrigo (/organizacoes/:orgId/admin). O menu, as permissões de cada
 * aba e os endereços antigos ficam em `domain/adminTabs.js`.
 */
import React, { useEffect, Suspense, lazy } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Building2, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import RouteErrorBoundary from '@/components/RouteErrorBoundary';
import RoleIntro from '@/components/RoleIntro';
import ManageBar from '@/components/nav/ManageBar';
import Seo from '@/components/Seo';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlags } from '@/core/lib/FeatureFlagsContext';
import { PERSONA_TYPE } from '@/core/domain/personas';
import { shelterRole } from '@/core/domain/myArea';
import { useManageArea } from '@/core/hooks/usePlaces';
import { useIsStaffPersonaActive } from '@/core/hooks/useStaffPersonaView';
import { plural } from '@/core/utils/plural';
import { cn } from '@/core/lib/utils';
import { useMyPets } from '@/modules/pets/hooks/usePets';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { useClub, useMyMembership } from '../hooks/useClubs';
import { CLUB_PERMISSION } from '../domain/constants';
import {
  canManageClubTeam, canManageVolunteers, canReplyInClubChat, hasAnyClubPermission, hasClubPermission, isClubOwner,
} from '../domain/permissions';
import { resolveTab, visibleMenu } from '../domain/adminTabs';
import AdminNav from '../components/AdminNav';
import ClubThemedScope from '../components/ClubThemedScope';

const ClubAdminTab = lazy(() => import('../components/ClubAdminTab'));
const ClubTeamTab = lazy(() => import('../components/ClubTeamTab'));
const ClubPetsDataGrid = lazy(() => import('../components/ClubPetsDataGrid'));
const ClubDonationsAdminTab = lazy(() => import('../components/ClubDonationsAdminTab'));
const ClubGeneralAdminTab = lazy(() => import('../components/ClubGeneralAdminTab'));
const ClubChatAdminTab = lazy(() => import('../components/ClubChatAdminTab'));
const ClubEventsTab = lazy(() => import('../components/ClubEventsTab'));
const ClubVerificationCard = lazy(() => import('../components/ClubVerificationCard'));
const TasksBoard = lazy(() => import('@/modules/shelter/components/tasks/TasksBoard'));
const ApplicationsList = lazy(() => import('@/modules/shelter/components/ApplicationsList'));
const ShelterReportTab = lazy(() => import('@/modules/shelter/components/ShelterReportTab'));
const ShelterHomeTab = lazy(() => import('@/modules/shelter/components/ShelterHomeTab'));
const ExhibitionsManager = lazy(() => import('@/modules/shelter/components/ExhibitionsManager'));
const VolunteersAdminTab = lazy(() => import('@/modules/shelter/components/VolunteersAdminTab'));
const PetOpsTab = lazy(() => import('@/modules/shelter/components/PetOpsTab'));
const StoreAdmin = lazy(() => import('@/modules/shelter/components/store/StoreAdmin'));
const FostersAdminTab = lazy(() => import('@/modules/shelter/components/FostersAdminTab'));
const ClubMuralTab = lazy(() => import('@/modules/shelter/components/ClubMuralTab'));
const ShelterOperationsTab = lazy(() => import('@/modules/shelter/components/ShelterOperationsTab'));
const ShelterOmbudTab = lazy(() => import('@/modules/shelter/components/ShelterOmbudTab'));
const ShelterAnnouncementsTab = lazy(() => import('@/modules/shelter/components/ShelterAnnouncementsTab'));
const ShelterGodparentsTab = lazy(() => import('@/modules/shelter/components/ShelterGodparentsTab'));
const ShelterFinanceTab = lazy(() => import('@/modules/shelter/components/ShelterFinanceTab'));
const ShelterSponsorsTab = lazy(() => import('@/modules/shelter/components/ShelterSponsorsTab'));
const ShelterCertificatesTab = lazy(() => import('@/modules/shelter/components/ShelterCertificatesTab'));
const ShelterDocumentsTab = lazy(() => import('@/modules/shelter/components/ShelterDocumentsTab'));

const ENTRY_ROLE = 'Você entrou como administração da Viralata';
const PAGE = 'arena-page mx-auto max-w-6xl px-4 pb-24 pt-3 sm:px-6 sm:pt-6';

function ContentSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true">
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-24 w-full rounded-2xl" />
    </div>
  );
}

export default function OrganizationAdminPanel() {
  const { orgId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();
  const { flags } = useFeatureFlags();
  const { data: club, isLoading: loadingClub, error: clubError, refetch: refetchClub } = useClub(orgId);
  const { data: membership, isLoading: loadingMembership, error: membershipError, refetch: refetchMembership } = useMyMembership(orgId);
  const { data: pets = [], isLoading: loadingPets } = useMyPets(orgId);
  // No acesso "Abrigo" a pessoa já está dentro do painel: sem link para a visão pública.
  const manageArea = useManageArea();
  const inShelterPersona = useIsStaffPersonaActive(PERSONA_TYPE.SHELTER_STAFF);

  const isLoading = loadingClub || loadingMembership;
  const failed = clubError || membershipError;
  const canAccess = hasAnyClubPermission(club, membership, user?.uid);

  useEffect(() => {
    if (isLoading || failed || !isAuthenticated || !club) return;
    if (!canAccess) {
      if (membership) toast.info('Você já faz parte da equipe.', { duration: 10_000, description: 'O painel abre quando alguém da administração disser o que você pode fazer.' });
      else toast.error('Você não tem permissão para administrar este abrigo.');
      navigate(`/organizacoes/${orgId}`, { replace: true });
    }
  }, [isLoading, failed, isAuthenticated, club, membership, canAccess, navigate, orgId]);

  if (isLoading) {
    return (
      <div className={cn(PAGE, 'space-y-4')} data-testid="org-admin-page">
        <Seo title="Painel do abrigo" description="Painel administrativo do abrigo." />
        <Skeleton className="h-16 w-full rounded-2xl" />
        <ContentSkeleton />
      </div>
    );
  }

  if (failed) {
    return (
      <div className={PAGE} data-testid="org-admin-page">
        <Seo title="Painel do abrigo" description="Painel administrativo do abrigo." />
        <ErrorState
          title="Não foi possível carregar este painel"
          description="Verifique sua conexão e tente de novo."
          onRetry={() => { refetchClub(); refetchMembership(); }}
        />
      </div>
    );
  }

  if (!club) {
    return (
      <div className={PAGE} data-testid="org-admin-page">
        <Seo title="Abrigo não encontrado" description="Abrigo não encontrado." />
        <EmptyState
          icon={Building2}
          title="Abrigo não encontrado"
          description="O abrigo que você procura não existe ou foi removido."
          action={<Button asChild><Link to="/organizacoes">Ver todos os abrigos</Link></Button>}
        />
      </div>
    );
  }

  if (!canAccess) return null;

  const allowed = (permission) => hasClubPermission(club, membership, permission, user?.uid);
  const isAdmin = isClubOwner(club, membership, user?.uid) || membership?.role === 'admin';
  const isOn = (flag) => Boolean(flags?.[flag]);
  const menu = visibleMenu({
    admin: isAdmin,
    // Conversas e ouvidoria são só do abrigo: o acesso da administração não as abre.
    ombud: isAdmin && !membership?.via_entry,
    animals: allowed(CLUB_PERMISSION.ANIMALS),
    feed: allowed(CLUB_PERMISSION.FEED),
    donations: allowed(CLUB_PERMISSION.DONATIONS),
    finance: allowed(CLUB_PERMISSION.FINANCE),
    team: canManageClubTeam(club, membership, user?.uid),
    chat: !membership?.via_entry && canReplyInClubChat(club, membership, user?.uid),
    volunteers: canManageVolunteers(club, membership, user?.uid),
  }, isOn);
  const { group, tab, view } = resolveTab(searchParams.get('tab'), menu);
  const has = (key) => menu.some((g) => g.tabs.some((t) => t.key === key));

  const actor = { uid: user?.uid, name: user?.displayName || membership?.user_name };
  const person = { uid: user?.uid, displayName: user?.displayName, email: user?.email };

  const content = {
    overview: () => (
      <ShelterHomeTab
        clubId={orgId}
        pets={pets}
        loadingPets={loadingPets}
        has={has}
        isAdmin={isAdmin}
        showToday={isOn(SHELTER_FEATURE_FLAG.SHELTER_DASHBOARD)}
      />
    ),
    animals: () => <ClubPetsDataGrid clubId={orgId} canManage />,
    applications: () => <ApplicationsList shelterClubId={orgId} canAdmin actor={person} />,
    health: () => <PetOpsTab key={view.key} variant={view.variant} shelterClubId={orgId} canManage />,
    adoptions: () => <PetOpsTab key={view.key} variant={view.variant} shelterClubId={orgId} canManage />,
    numbers: () => <ShelterReportTab clubId={orgId} clubName={club.name} has={has} />,
    tasks: () => <TasksBoard clubId={orgId} actor={actor} canManage={isAdmin || allowed(CLUB_PERMISSION.ANIMALS)} />,
    team: () => <ClubTeamTab club={club} />,
    volunteers: () => <VolunteersAdminTab view={view.key} shelterClubId={orgId} club={club} currentUserUid={user?.uid} />,
    foster: () => <FostersAdminTab shelterClubId={orgId} canAbriho actor={person} />,
    operations: () => <ShelterOperationsTab clubId={orgId} isAdmin={isAdmin} />,
    feed: () => <ClubMuralTab clubId={orgId} />,
    chat: () => <ClubChatAdminTab club={club} />,
    exhibitions: () => <ExhibitionsManager shelterClubId={orgId} actor={person} />,
    events: () => <ClubEventsTab clubId={orgId} />,
    announcements: () => <ShelterAnnouncementsTab clubId={orgId} clubName={club.name} />,
    ombud: () => <ShelterOmbudTab clubId={orgId} />,
    store: () => <StoreAdmin club={club} actor={actor} />,
    donations: () => <ClubDonationsAdminTab club={club} canFinance={has('finance')} />,
    finance: () => <ShelterFinanceTab clubId={orgId} clubName={club.name} canManage isAdmin={isAdmin} />,
    godparents: () => <ShelterGodparentsTab clubId={orgId} clubName={club.name} />,
    sponsors: () => <ShelterSponsorsTab clubId={orgId} />,
    general: () => (
      <div className="space-y-6">
        <ClubVerificationCard club={club} />
        <ClubGeneralAdminTab club={club} />
        <ClubAdminTab club={club} />
      </div>
    ),
    documents: () => <ShelterDocumentsTab clubId={orgId} />,
    certificates: () => <ShelterCertificatesTab clubId={orgId} isAdmin={isAdmin} />,
  };

  const location = [club.city, club.state].filter(Boolean).join(', ');
  const initials = (club.name || 'A').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

  return (
    <ClubThemedScope club={club} className={PAGE} data-testid="org-admin-page">
      <Seo title={`Painel: ${club.name || 'Abrigo'}`} description={`Painel administrativo de ${club.name || 'abrigo'}.`} />

      <ManageBar
        of="do abrigo" publicTo={`/organizacoes/${orgId}`}
        role={membership?.via_entry ? ENTRY_ROLE : shelterRole({ ...club, my_role: membership?.role, my_permissions: membership?.permissions }, user?.uid).summary}
      />
      {/* Quem administra já tem os primeiros passos do abrigo na aba Início. */}
      {membership?.role === 'member' && tab.key === 'overview' && <RoleIntro id="equipe" className="mb-4" />}
      <header className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary text-base font-extrabold text-primary-foreground sm:h-14 sm:w-14 sm:text-xl" aria-hidden="true">
          {club.logo_url ? <img src={club.logo_url} alt="" className="h-full w-full object-cover" /> : initials}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-extrabold leading-tight tracking-tight text-foreground sm:text-2xl">{club.name || 'Abrigo'}</h1>
          <p className="truncate text-sm text-muted-foreground">
            {[location, !loadingPets && plural(pets.length, 'pet')].filter(Boolean).join(' · ') || 'Painel do abrigo'}
          </p>
        </div>
        {!inShelterPersona && !manageArea && (
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link to={`/organizacoes/${orgId}`}>
              <ExternalLink className="h-4 w-4 sm:mr-1.5" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Ver página pública</span>
            </Link>
          </Button>
        )}
      </header>

      <div className="mb-5 mt-3 space-y-1 border-b border-border pb-2 sm:mt-5 sm:space-y-2">
        <AdminNav
          label="Áreas do painel"
          activeKey={group.key}
          items={menu.map((g) => ({ key: g.key, to: g.tabs[0].key, label: g.label, icon: g.icon }))}
        />
        {group.tabs.length > 1 && (
          <AdminNav
            label={group.label}
            tone="secondary"
            activeKey={tab.key}
            items={group.tabs.map((t) => ({ key: t.key, to: t.key, label: t.label, icon: t.icon }))}
          />
        )}
        {tab.views && (
          <AdminNav
            label={tab.label}
            tone="plain"
            activeKey={view.key}
            items={tab.views.map((v) => ({ key: v.key, to: v.key, label: v.label }))}
          />
        )}
      </div>

      <RouteErrorBoundary path={view?.key || tab.key}>
        <Suspense fallback={<ContentSkeleton />}>{content[tab.key]()}</Suspense>
      </RouteErrorBoundary>
    </ClubThemedScope>
  );
}
