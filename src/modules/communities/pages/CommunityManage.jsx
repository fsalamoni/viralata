/** Gestão da comunidade (/comunidade/:id/gestao, flag `manage_area_v1`): só para quem administra. */
import { Link, useParams, useSearchParams } from 'react-router-dom';
import FlagOff from '@/components/FlagOff';
import { CalendarDays, Lock, Settings, Ticket, Users } from 'lucide-react';
import ErrorState from '@/components/ErrorState';
import RoleIntro from '@/components/RoleIntro';
import ManageBar from '@/components/nav/ManageBar';
import Seo from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useManageArea } from '@/core/hooks/usePlaces';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import AdminNav from '@/modules/organizations/components/AdminNav';
import EventsTab from '../components/EventsTab';
import InviteTab from '../components/InviteTab';
import PeopleTab from '../components/PeopleTab';
import SettingsTab from '../components/SettingsTab';
import { communityAccess } from '../domain/permissions';
import { useCommunity, useMyCommunityMembership } from '../hooks/useCommunities';

const TABS = [
  { key: 'pessoas', label: 'Pessoas', icon: Users, hint: 'Nos três pontos de cada pessoa você dá tarefas, torna administrador ou remove.', Content: PeopleTab },
  { key: 'eventos', label: 'Eventos', icon: CalendarDays, hint: 'Marque encontros. Eles aparecem na página da comunidade e na agenda de eventos.', Content: EventsTab },
  { key: 'convites', label: 'Convites', icon: Ticket, hint: 'Chame gente para a comunidade.', Content: InviteTab },
  { key: 'dados', label: 'Dados', icon: Settings, hint: 'Nome, descrição, cidade e capa: é o que aparece na página pública.', Content: SettingsTab },
];

export default function CommunityManage() {
  const { communityId } = useParams();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const page = useArenaPageClasses('arena-page mx-auto w-full max-w-4xl px-4 py-4 pb-12 sm:px-6 sm:py-6');
  const on = useManageArea();
  const community = useCommunity(communityId);
  const membership = useMyCommunityMembership(communityId);
  const publicTo = `/comunidade/${communityId}`;

  if (!on) return <FlagOff to={`${publicTo}?tab=config`} />;
  if (community.isLoading || membership.isLoading) {
    return <div className={page} aria-busy="true"><Skeleton className="h-14 rounded-xl" /><Skeleton className="mt-4 h-48 rounded-2xl" /></div>;
  }
  if (community.isError || membership.isError) {
    return (
      <div className={page}>
        <ErrorState
          title="Não deu para abrir a gestão" description="Confira a internet e tente de novo."
          onRetry={() => { community.refetch(); membership.refetch(); }}
        />
      </div>
    );
  }
  const access = communityAccess(community.data, membership.data, user?.uid);
  if (!community.data || !access.isAdmin) {
    return (
      <div className={page}>
        <Seo title="Gestão da comunidade" />
        <EmptyState
          icon={Lock}
          title={community.data ? 'Só quem administra abre a gestão' : 'Comunidade não encontrada'}
          description={community.data ? 'Peça a quem cuida da comunidade para incluir você na administração.' : 'Ela pode ter sido excluída, ou o link está incompleto.'}
          action={<Button asChild><Link to={community.data ? publicTo : '/comunidade'}>{community.data ? 'Ver a página da comunidade' : 'Ver todas as comunidades'}</Link></Button>}
        />
      </div>
    );
  }

  const tab = TABS.find((t) => t.key === params.get('tab')) || TABS[0];
  return (
    <div className={page} data-testid="community-manage-page">
      <Seo title={`Gestão: ${community.data.name}`} />
      <ManageBar of="da comunidade" role={(membership.data?.via_entry && 'Você entrou como administração da Viralata') || (access.isOwner ? 'Você criou e administra' : 'Você administra')} publicTo={publicTo} />
      {!membership.data?.via_entry && tab === TABS[0] && <RoleIntro id="comunidade-gestao" className="mb-4" />}
      <h1 className="break-words text-2xl font-extrabold leading-tight text-foreground sm:text-3xl">{community.data.name}</h1>
      <div className="mb-4 mt-3 border-b border-border pb-2">
        <AdminNav label="Áreas da gestão" activeKey={tab.key} items={TABS.map(({ key, label, icon }) => ({ key, to: key, label, icon }))} />
      </div>
      <p className="mb-4 text-sm text-muted-foreground">{tab.hint}</p>
      <tab.Content community={community.data} access={access} />
    </div>
  );
}
