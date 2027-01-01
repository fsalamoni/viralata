/**
 * Página pública do abrigo (/organizacoes/:orgId). /abrigos/:id redireciona
 * para cá: existe uma página só por abrigo.
 *
 * É só para ver, curtir, comentar, doar e pedir para participar. A gestão
 * acontece no painel (/organizacoes/:orgId/admin), por isso todo `canManage*`
 * aqui é falso.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowLeft, Building2, PawPrint, MessageSquare, HandCoins, Wallet, Users, Info,
  HeartHandshake, Store, UserPlus,
} from 'lucide-react';
import Seo from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { safeHttpUrl } from '@/core/lib/externalUrl';
import { isClubPubliclyVisible } from '@/modules/communities/domain/directory';
import { useMyPets } from '@/modules/pets/hooks/usePets';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { useStoreSettings } from '@/modules/shelter/hooks/useShelterStore';
import ShelterStorePublicTab from '@/modules/shelter/components/store/ShelterStorePublicTab';
import ShelterMuralPublicBlock from '@/modules/shelter/components/ShelterMuralPublicBlock';
import VolunteerCtaCard from '@/modules/shelter/components/VolunteerCtaCard';
import FosterCtaCard from '@/modules/shelter/components/FosterCtaCard';
import GodparentCard from '@/modules/shelter/components/GodparentCard';
import PublicAccountsTab from '@/modules/shelter/components/finance/PublicAccountsTab';
import { getClub } from '../services/clubService';
import {
  useMyMembership, useRequestToJoinClub, useMyJoinRequests, useMyClubInvites,
} from '../hooks/useClubs';
import { JOIN_REQUEST_STATUS } from '../domain/constants';
import ClubPetsPublicTab from '../components/ClubPetsPublicTab';
import ClubGeneralTab from '../components/ClubGeneralTab';
import ClubDonationsTab from '../components/ClubDonationsTab';
import ClubTeamPublicTab from '../components/ClubTeamPublicTab';
import ClubVolunteersPublicTab from '../components/ClubVolunteersPublicTab';
import ClubCover from '../components/ClubCover';
import ClubThemedScope from '../components/ClubThemedScope';
import TeamInvite from '../components/TeamInvite';

const TABS = [
  { key: 'general', label: 'Sobre', icon: Info },
  { key: 'pets', label: 'Animais', icon: PawPrint },
  { key: 'feed', label: 'Mural', icon: MessageSquare },
  { key: 'donations', label: 'Doações', icon: HandCoins },
  { key: 'volunteers', label: 'Voluntários', icon: HeartHandshake },
  { key: 'finance', label: 'Prestação de contas', icon: Wallet },
  { key: 'team', label: 'Equipe', icon: Users },
];

const PAGE = 'arena-page mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8';

function buildJsonLd(club) {
  const instagram = String(club.instagram || '').trim().replace(/^@/, '');
  const instagramUrl = instagram && (safeHttpUrl(instagram) || `https://instagram.com/${instagram}`);
  // "<" escapado: o texto vem do abrigo e não pode fechar a tag <script>.
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'AnimalShelter',
    name: club.name,
    description: club.description || undefined,
    image: club.logo_url || club.cover_url || undefined,
    url: `https://viralata.web.app/organizacoes/${club.id}`,
    email: club.contact_email || undefined,
    telephone: club.contact_phone || undefined,
    address: club.city ? {
      '@type': 'PostalAddress',
      addressLocality: club.city,
      addressRegion: club.state,
      addressCountry: 'BR',
    } : undefined,
    sameAs: instagramUrl ? [instagramUrl] : undefined,
  }).replace(/</g, '\\u003c');
}

export default function ClubDetail() {
  const { orgId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: club, isLoading, isError, refetch } = useQuery({
    queryKey: ['club', orgId],
    queryFn: () => getClub(orgId),
    enabled: Boolean(orgId),
  });
  const { data: found, isLoading: loadingMembership } = useMyMembership(orgId);
  // Acesso da administração vale no painel: aqui ela vê a página como visitante.
  const membership = found?.via_entry ? null : found;
  const { data: myRequests = [] } = useMyJoinRequests();
  const { data: myInvites = [] } = useMyClubInvites();
  const requestToJoin = useRequestToJoinClub();
  const { data: pets = [] } = useMyPets(orgId);

  // Com o acesso por tipo ligado, esta é a visão do público também para quem
  // é da equipe: o painel fica no acesso "Abrigo".
  const v4Enabled = useFeatureFlag(FEATURE_FLAG.V4_PERSONA_ENABLED);
  const ombud = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_OMBUD_V1);
  const storeFlag = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_STORE_V1);
  const { data: storeSettings } = useStoreSettings(storeFlag ? orgId : null);
  const storePublic = Boolean(storeFlag && storeSettings?.enabled && storeSettings?.public_visible);
  const tabs = storePublic ? [...TABS, { key: 'store', label: 'Loja', icon: Store }] : TABS;

  // Aceita também os links antigos no formato ?tab=content:pets.
  const urlTab = (searchParams.get('tab') || '').split(':').pop();
  const activeTab = tabs.some((t) => t.key === urlTab) ? urlTab : 'general';
  const setActiveTab = (tab) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  // Link direto para uma aba (campanha, loja): no celular a capa toma a primeira tela inteira.
  const tabBar = useRef(null);
  const [linked] = useState(Boolean(urlTab));
  const ready = !isLoading && !loadingMembership && Boolean(club);
  useEffect(() => {
    if (ready && linked) tabBar.current?.scrollIntoView({ block: 'center' });
  }, [ready, linked]);
  useEffect(() => {
    const list = tabBar.current?.querySelector('[role=tablist]');
    const active = list?.querySelector('[data-state=active]');
    if (active) list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
  }, [ready, activeTab]);

  if (isLoading || loadingMembership) {
    return (
      <div className={`${PAGE} space-y-6 py-6`} aria-busy="true">
        <Skeleton className="h-52 w-full rounded-2xl" />
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  const isMember = Boolean(membership || (user?.uid && club?.created_by === user.uid));

  if (isError || !club || (!isClubPubliclyVisible(club) && !isMember)) {
    return (
      <div className={`${PAGE} py-6`} data-testid="club-detail-page">
        <Seo title="Abrigo não encontrado" />
        <EmptyState
          icon={Building2}
          title={isError ? 'Não foi possível abrir o abrigo' : 'Abrigo não encontrado'}
          description={isError
            ? 'Verifique sua conexão e tente de novo.'
            : 'O abrigo que você procura não existe ou não está visível no momento.'}
          action={(
            <div className="flex flex-wrap justify-center gap-2">
              {isError && <Button variant="outline" onClick={() => refetch()}>Tentar de novo</Button>}
              <Button asChild><Link to="/organizacoes">Ver todos os abrigos</Link></Button>
            </div>
          )}
        />
      </div>
    );
  }

  const animals = pets.filter((p) => !p.status || p.status === 'available').length;
  const invite = !isMember && myInvites.find((i) => i.club_id === orgId);
  const isPending = myRequests.some(
    (r) => r.club_id === orgId && r.status === JOIN_REQUEST_STATUS.PENDING,
  );

  const handleRequest = async () => {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    try {
      const res = await requestToJoin.mutateAsync(club);
      if (res?.alreadyMember) toast.success('Você já faz parte deste abrigo.');
      else toast.success(`Pedido enviado para ${club.name}.`);
    } catch (err) {
      toast.error(err.message || 'Não foi possível enviar o pedido.');
    }
  };

  return (
    <ClubThemedScope club={club}>
      <Seo
        title={club.name}
        description={club.description || `Conheça ${club.name} e os animais para adoção.`}
        image={club.logo_url || undefined}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: buildJsonLd(club) }}
      />
      <ClubCover
        club={club}
        stats={{ followers: club.member_count || 0, animals }}
        isAdmin={isMember && !v4Enabled}
      />

      <div className={`${PAGE} pb-12`} data-testid="club-detail-page">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1 pt-3">
          <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
            <Link to="/organizacoes">
              <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> Todos os abrigos
            </Link>
          </Button>
          {!isMember && !invite && (
            isPending ? (
              <Button size="sm" variant="outline" disabled>Pedido enviado</Button>
            ) : (
              <Button size="sm" variant="outline" onClick={handleRequest} disabled={requestToJoin.isPending}>
                <UserPlus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {requestToJoin.isPending ? 'Enviando...' : 'Pedir para entrar na equipe'}
              </Button>
            )
          )}
        </div>
        {invite && <TeamInvite invite={invite} />}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div ref={tabBar} className="mt-2 overflow-x-auto border-b border-border/60 pb-1">
            <TabsList className="arena-admin-tabs">
              {tabs.map((tab) => (
                <TabsTrigger
                  key={tab.key}
                  value={tab.key}
                  className="arena-tab-pill gap-1.5 data-[state=active]:text-white data-[state=active]:[background:var(--cover-gradient)]"
                >
                  <tab.icon className="h-4 w-4" aria-hidden="true" /> {tab.label}
                  {tab.key === 'pets' && animals > 0 && ` (${animals})`}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <TabsContent value="general" className="mt-6 space-y-6 outline-none">
            <ClubGeneralTab club={club} />
            <VolunteerCtaCard clubId={orgId} clubName={club.name} />
            <FosterCtaCard clubId={orgId} clubName={club.name} />
            {ombud && (
              <p className="text-sm text-muted-foreground">
                Tem uma reclamação, denúncia, sugestão ou elogio?{' '}
                <Link to={`/organizacoes/${orgId}/ouvidoria`} className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
                  Fale com a ouvidoria
                </Link>
                . Pode ser anônimo.
              </p>
            )}
          </TabsContent>

          <TabsContent value="pets" className="mt-6 outline-none">
            <ClubPetsPublicTab clubId={orgId} clubName={club.name} />
          </TabsContent>

          <TabsContent value="feed" className="mt-6 outline-none">
            <ShelterMuralPublicBlock clubId={orgId} />
          </TabsContent>

          <TabsContent value="donations" className="mt-6 outline-none">
            <GodparentCard clubId={orgId} club={club} />
            <ClubDonationsTab clubId={orgId} club={club} />
          </TabsContent>

          <TabsContent value="volunteers" className="mt-6 outline-none">
            <ClubVolunteersPublicTab clubId={orgId} club={club} />
          </TabsContent>

          <TabsContent value="finance" className="mt-6 outline-none">
            <PublicAccountsTab clubId={orgId} />
          </TabsContent>

          <TabsContent value="team" className="mt-6 outline-none">
            <ClubTeamPublicTab clubId={orgId} club={club} viewerMembership={membership} />
          </TabsContent>

          {storePublic && (
            <TabsContent value="store" className="mt-6 outline-none">
              <ShelterStorePublicTab club={club} settings={storeSettings} />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </ClubThemedScope>
  );
}
