/**
 * Página da comunidade: a mesma para quem visita, participa e administra.
 * Com `manage_area_v1`, cuidar dela fica em CommunityManage.
 */
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, CalendarDays, LogOut, MapPin, MessageCircle, MessageSquare, Settings, UserPlus, Users,
} from 'lucide-react';
import ErrorState from '@/components/ErrorState';
import Seo from '@/components/Seo';
import { SocialShare } from '@/components/SocialShare';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PERSONA_TYPE } from '@/core/domain/personas';
import { useManageArea } from '@/core/hooks/usePlaces';
import { useIsStaffPersonaActive } from '@/core/hooks/useStaffPersonaView';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { cn } from '@/core/lib/utils';
import { plural } from '@/core/utils/plural';
import PartnerBanner from '@/modules/partners/components/PartnerBanner';
import { run } from '@/modules/shelter/components/operations/shared';
import EventsTab from '../components/EventsTab';
import ForumTab from '../components/ForumTab';
import MuralTab from '../components/MuralTab';
import PeopleTab from '../components/PeopleTab';
import SettingsTab from '../components/SettingsTab';
import {
  useCommunity, useCommunityAccess, useJoinCommunity, useRemoveCommunityMember,
} from '../hooks/useCommunities';

const TABS = [
  { key: 'mural', label: 'Mural', icon: MessageSquare, Content: MuralTab },
  { key: 'forum', label: 'Conversas', icon: MessageCircle, Content: ForumTab },
  { key: 'eventos', label: 'Eventos', icon: CalendarDays, Content: EventsTab },
  { key: 'pessoas', label: 'Pessoas', icon: Users, Content: PeopleTab },
  { key: 'config', label: 'Configurações', icon: Settings, Content: SettingsTab, adminOnly: true },
];

// Endereços do painel antigo e das abas que mudaram de nome.
const OLD_TABS = { sobre: 'pessoas', equipe: 'pessoas', team: 'pessoas', feed: 'mural', overview: 'mural', events: 'eventos', settings: 'config' };

export default function CommunityDetail() {
  const { communityId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  const page = useArenaPageClasses('arena-page mx-auto w-full max-w-4xl space-y-5 px-4 py-6 pb-12 sm:px-6');
  const inCommunity = useIsStaffPersonaActive(PERSONA_TYPE.COMMUNITY_STAFF);
  const { data: community, isLoading, isError, refetch } = useCommunity(communityId);
  const access = useCommunityAccess(community);
  const manageArea = useManageArea();
  const join = useJoinCommunity(communityId);
  const leave = useRemoveCommunityMember(communityId);

  if (isLoading) {
    return <div className={page} aria-busy="true"><Skeleton className="h-52 rounded-2xl" /><Skeleton className="h-12 rounded-2xl" /><Skeleton className="h-48 rounded-2xl" /></div>;
  }
  if (isError || !community) {
    return (
      <div className={page}>
        <Seo title="Comunidade não encontrada" />
        {isError
          ? <ErrorState title="Não deu para abrir a comunidade" description="Confira a internet e tente de novo." onRetry={refetch} />
          : (
            <EmptyState
              icon={Users} title="Comunidade não encontrada" description="Ela pode ter sido excluída, ou o link está incompleto."
              action={<Button asChild><Link to="/comunidade">Ver todas as comunidades</Link></Button>}
            />
          )}
      </div>
    );
  }

  const tabs = TABS.filter((t) => !t.adminOnly || (access.isAdmin && !manageArea));
  // Aceita também os links antigos no formato "content:mural".
  const asked = (params.get('tab') || '').split(':').pop();
  const wanted = OLD_TABS[asked] || asked;
  if (manageArea && access.isAdmin && wanted === 'config') return <Navigate to={`/comunidade/${communityId}/gestao?tab=dados`} replace />;
  const active = tabs.some((t) => t.key === wanted) ? wanted : 'mural';
  const place = [community.city, community.state].filter(Boolean).join(' / ');

  const handleJoin = () => (user?.uid
    ? run(join, undefined, `Você agora participa de ${community.name}.`)
    : navigate('/login', { state: { from: location } }));
  const handleLeave = async () => {
    const ok = await confirm({
      title: `Sair de ${community.name}?`, description: 'O que você escreveu continua aqui. Dá para voltar quando quiser.', confirmLabel: 'Sair', cancelLabel: 'Ficar',
    });
    if (ok) run(leave, user.uid, 'Você saiu da comunidade.');
  };
  const joinButton = !access.isMember && (
    <Button onClick={handleJoin} disabled={join.isPending}><UserPlus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Participar</Button>
  );

  return (
    <div className={page} data-testid="community-detail-page">
      <Seo title={community.name} description={community.description || `Comunidade ${community.name} na Viralata.`} image={community.cover_url || undefined} />
      {/* No acesso de comunidade, a pessoa já está "dentro" dela: a lista de todas fica no outro menu. */}
      {!inCommunity && (
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
          <Link to="/comunidade"><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Todas as comunidades</Link>
        </Button>
      )}

      <header className="overflow-hidden rounded-2xl border border-border bg-card">
        {community.cover_url && <img src={community.cover_url} alt="" className="h-32 w-full object-cover sm:h-48" />}
        <div className="space-y-4 p-4 sm:p-6">
          <div>
            <h1 className="break-words text-2xl font-extrabold leading-tight text-foreground sm:text-3xl">{community.name}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {place && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden="true" />{place}</span>}
              {community.member_count > 0 && <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" aria-hidden="true" />{plural(community.member_count, 'participante')}</span>}
            </p>
          </div>
          {community.description && <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">{community.description}</p>}
          <div className="flex flex-wrap gap-2">
            {joinButton}
            {manageArea && access.isAdmin && (
              <Button asChild><Link to={`/comunidade/${communityId}/gestao`}><Settings className="mr-1.5 h-4 w-4" aria-hidden="true" /> Abrir gestão</Link></Button>
            )}
            <SocialShare path={`/comunidade/${communityId}`} title={community.name} text={`Participe da comunidade ${community.name} na Viralata.`} />
            {access.isMember && !access.isOwner && (
              <Button variant="ghost" className="text-muted-foreground" onClick={handleLeave} disabled={leave.isPending}>
                <LogOut className="mr-1.5 h-4 w-4" aria-hidden="true" /> Sair
              </Button>
            )}
          </div>
        </div>
      </header>
      <PartnerBanner position="community_detail_inline" />

      <Tabs value={active} onValueChange={(tab) => setParams({ tab }, { replace: true })}>
        <TabsList className="mb-5 h-auto w-full overflow-x-auto rounded-xl">
          {tabs.map(({ key, label, icon: Icon, adminOnly }) => (
            // No celular, só os nomes (e a engrenagem), para caber tudo sem rolar.
            <TabsTrigger key={key} value={key} className="min-h-10 flex-auto gap-1.5 rounded-lg px-2 sm:px-3">
              <Icon className={cn('h-4 w-4 shrink-0', !adminOnly && 'hidden sm:block')} aria-hidden="true" />
              <span className={cn(adminOnly && 'sr-only sm:not-sr-only')}>{label}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map(({ key, Content }) => (
          <TabsContent key={key} value={key} className="mt-0">
            <Content community={community} access={access} readOnly={manageArea} joinButton={joinButton} />
          </TabsContent>
        ))}
      </Tabs>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: buildJsonLd(community) }} />
    </div>
  );
}

function buildJsonLd(community) {
  // "<" escapado: o texto vem da comunidade e não pode fechar a tag <script>.
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: community.name,
    description: community.description || undefined,
    image: community.cover_url || undefined,
    url: `https://viralata.web.app/comunidade/${community.id}`,
    location: community.city ? { '@type': 'Place', name: community.city, address: [community.city, community.state].filter(Boolean).join(' / ') } : undefined,
  }).replace(/</g, '\\u003c');
}
