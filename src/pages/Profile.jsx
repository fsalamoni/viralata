/**
 * Perfil (`/perfil`): quem é a pessoa, atalhos para tudo que é dela e o que
 * espera por ela agora (propostas de lar temporário, tarefas, eventos).
 */
import { useEffect } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, ChevronRight, Heart, HeartHandshake, Home, LogOut, PawPrint, Pencil, Radar, Settings, ShoppingBag,
} from 'lucide-react';
import { Seo } from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/ui/user-avatar';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useAdoption } from '@/core/hooks/useAdoption';
import { usePlacesEnabled } from '@/core/hooks/usePlaces';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { personName } from '@/core/utils/person';
import { plural } from '@/core/utils/plural';
import { UpcomingEventsSection } from '@/modules/communities/components/UpcomingEventsSection';
import { useMyUpcomingCommunityEvents } from '@/modules/communities/hooks/useCommunities';
import { MyFostersSection } from '@/modules/shelter/components/MyFostersSection';
import { MyTasksSection } from '@/modules/shelter/components/MyTasksSection';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { isTerminal } from '@/modules/shelter/domain/operational/adoption';
import { useMyApplications } from '@/modules/shelter/hooks/useAdoptionApplications';
import { useMyFosters } from '@/modules/shelter/hooks/useFosters';
import { useMyShelterTasks } from '@/modules/shelter/hooks/useShelterTasks';
import { useUserVolunteerRosters } from '@/modules/shelter/hooks/useVolunteerProfile';
import MyArea from './MyArea';

/** Âncoras de quando o perfil tinha abas. Continuam em avisos e links antigos. */
const MOVED = {
  '#adocoes': '/meu-painel',
  '#adoptions': '/meu-painel',
  '#volunteer': '/perfil/voluntario',
  '#privacy': '/preferencias#conta',
  '#excluir-conta': '/preferencias#excluir-conta',
};

function Shortcut({ to, icon: Icon, title, detail }) {
  return (
    <li>
      <Link to={to} className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/40">
        <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-foreground">{title}</span>
          <span className="block text-sm text-muted-foreground">{detail}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  );
}

export default function Profile() {
  const places = usePlacesEnabled();
  const myArea = useFeatureFlag(FEATURE_FLAG.MY_AREA_V1);
  const { hash } = useLocation();
  if (MOVED[hash]) return <Navigate to={MOVED[hash]} replace />;
  return places && myArea ? <MyArea /> : <ProfileClassic />;
}

function ProfileClassic() {
  const { user, userProfile, signOut } = useAuth();
  const { adopts } = useAdoption();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const storeEnabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_STORE_V1);
  const helpEnabled = useFeatureFlag(FEATURE_FLAG.HELP_CENTER_V1);
  const uid = user?.uid;
  const { data: applications = [] } = useMyApplications(uid);
  const { data: rosters = [] } = useUserVolunteerRosters(uid);
  const { data: tasks = [] } = useMyShelterTasks(uid);
  const { data: events = [] } = useMyUpcomingCommunityEvents(uid);
  const fosters = useMyFosters(uid);
  const placements = fosters.data ?? [];

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash, placements.length, tasks.length]);

  const openRequests = applications.filter((a) => !isTerminal(a.status)).length;
  const proposals = placements.filter((p) => p.status === 'pending').length;
  const isVolunteer = rosters.some((r) => r.status !== 'left');
  const name = personName(user, userProfile, 'Seu perfil');
  const place = [userProfile?.city, userProfile?.state].filter(Boolean).join(', ');

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 pb-12 sm:px-6" data-testid="profile-page">
      <Seo title="Meu perfil — Viralata" description="Suas adoções, seus pets, seu voluntariado e sua conta." />

      <header className="flex flex-wrap items-center gap-4">
        <UserAvatar name={name} photoUrl={userProfile?.photo_url || user?.photoURL} size="lg" />
        <div className="min-w-0 flex-[1_1_12rem]">
          <h1 className="break-words text-2xl font-extrabold tracking-tight sm:text-3xl">{name}</h1>
          <p className="truncate text-sm text-muted-foreground">{user?.email}</p>
          {place && <p className="text-sm text-muted-foreground">{place}</p>}
        </div>
        <Button asChild variant="outline">
          <Link to="/onboarding?edit=1"><Pencil className="h-4 w-4" aria-hidden="true" />Editar perfil</Link>
        </Button>
      </header>

      {proposals > 0 && (
        <a href="#lares-temporarios" className="flex min-h-14 items-center gap-3 rounded-2xl border border-primary/40 bg-primary/5 px-4 py-3">
          <Bell className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <span className="flex-1 font-semibold">
            {plural(proposals, 'proposta de lar temporário espera', 'propostas de lar temporário esperam')} sua resposta
          </span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>
      )}

      <nav aria-label="Atalhos da sua conta">
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {(adopts || applications.length > 0) && <Shortcut
            to="/meu-painel" icon={Heart} title="Minhas adoções"
            detail={openRequests ? plural(openRequests, 'pedido em andamento', 'pedidos em andamento') : 'Seus pedidos e os pets que você guardou.'}
          />}
          <Shortcut to="/meus-pets" icon={PawPrint} title="Meus pets" detail="Os que você cadastrou para adoção." />
          {adopts
            ? <Shortcut to="/radar" icon={Radar} title="Radar de pets" detail="Avisa quando aparece um pet do jeito que você procura." />
            : <Shortcut to="/preferencias#adocao" icon={Heart} title="Quero adotar também" detail="A adoção está desligada na sua conta. Ligue quando quiser." />}
          {isVolunteer
            ? <Shortcut to="/perfil/voluntario" icon={HeartHandshake} title="Meu voluntariado" detail="Sua agenda, escalas abertas e tarefas." />
            : <Shortcut to="/voluntarios" icon={HeartHandshake} title="Ser voluntário" detail="Ajude um abrigo com passeios, transporte e eventos." />}
          {fosters.isSuccess && placements.length === 0 && (
            <Shortcut to="/lares-temporarios" icon={Home} title="Lar temporário" detail="Cuide de um pet em casa até ele ser adotado." />
          )}
          {storeEnabled && <Shortcut to="/meus-pedidos" icon={ShoppingBag} title="Minhas compras" detail="Pedidos feitos às lojas dos abrigos." />}
          <Shortcut to="/preferencias" icon={Settings} title="Preferências e conta" detail="Avisos, aparência, baixar seus dados e excluir conta." />
        </ul>
      </nav>

      {(placements.length > 0 || fosters.isError) && (
        <div id="lares-temporarios" className="scroll-mt-24"><MyFostersSection userUid={uid} /></div>
      )}
      {tasks.length > 0 && <div id="tarefas" className="scroll-mt-24"><MyTasksSection userUid={uid} /></div>}
      {events.length > 0 && <UpcomingEventsSection userUid={uid} />}

      <div className="flex flex-wrap gap-2">
        {helpEnabled && <Button asChild variant="ghost"><Link to="/ajuda">Ajuda</Link></Button>}
        <Button variant="ghost" onClick={handleSignOut}><LogOut className="h-4 w-4" aria-hidden="true" />Sair da conta</Button>
      </div>
    </div>
  );
}
