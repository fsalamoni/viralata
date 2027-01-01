/**
 * Minha área (`/perfil` com a flag `my_area_v1`): o que precisa da pessoa agora,
 * o que é dela, onde ela trabalha ou participa (com o papel e o que ele permite)
 * e a conta. Cada função da conta aparece uma vez, no grupo dela.
 */
import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, Building2, ChevronRight, Heart, HeartHandshake, Home, LifeBuoy, ListTodo, LogOut, MessageCircle, PawPrint, Pencil, Plus,
  Radar, Settings, Shield, ShoppingBag, Users,
} from 'lucide-react';
import RoleIntro from '@/components/RoleIntro';
import { Seo } from '@/components/Seo';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { UserAvatar } from '@/components/ui/user-avatar';
import { byRole, communityRole, shelterRole } from '@/core/domain/myArea';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useAdoption } from '@/core/hooks/useAdoption';
import { useManageArea } from '@/core/hooks/usePlaces';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { personName } from '@/core/utils/person';
import { plural } from '@/core/utils/plural';
import { UpcomingEventsSection } from '@/modules/communities/components/UpcomingEventsSection';
import { useMyCommunities, useMyUpcomingCommunityEvents } from '@/modules/communities/hooks/useCommunities';
import TeamInvite from '@/modules/organizations/components/TeamInvite';
import { useMyClubInvites, useMyClubs } from '@/modules/organizations/hooks/useClubs';
import { useMyPets } from '@/modules/pets/hooks/usePets';
import { MyFostersSection } from '@/modules/shelter/components/MyFostersSection';
import { MyTasksSection } from '@/modules/shelter/components/MyTasksSection';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { isTerminal } from '@/modules/shelter/domain/operational/adoption';
import { isOpenTask } from '@/modules/shelter/domain/operational/tasks';
import { useMyApplications } from '@/modules/shelter/hooks/useAdoptionApplications';
import { useMyFosters } from '@/modules/shelter/hooks/useFosters';
import { useMyShelterTasks } from '@/modules/shelter/hooks/useShelterTasks';
import { useUserVolunteerRosters } from '@/modules/shelter/hooks/useVolunteerProfile';

const LIST = 'divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card';

function Group({ id, title, hint, children }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div>
        <h2 id={id} className="text-lg font-bold text-foreground">{title}</h2>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Row({ to, icon: Icon, title, detail }) {
  const Tag = to.startsWith('#') ? 'a' : Link;
  return (
    <li>
      <Tag {...(Tag === 'a' ? { href: to } : { to })} className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/40">
        <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-foreground">{title}</span>
          <span className="block text-sm text-muted-foreground">{detail}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Tag>
    </li>
  );
}

/** Um abrigo ou comunidade: papel, entrada da gestão e página pública, sem misturar as duas. */
function PlaceCard({ icon: Icon, name, summary, can = [], manageTo, publicTo }) {
  return (
    <li className="space-y-3 p-4">
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <h3 className="break-words font-semibold text-foreground">{name}</h3>
          <p className="text-sm text-muted-foreground">{summary}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {manageTo && <Button asChild size="sm"><Link to={manageTo}>Abrir gestão<span className="sr-only"> de {name}</span></Link></Button>}
        {publicTo && <Button asChild size="sm" variant="outline"><Link to={publicTo}>Ver página<span className="sr-only"> de {name}</span></Link></Button>}
      </div>
      {can.length > 0 && (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2.5 font-medium text-foreground">O que você pode fazer aqui</summary>
          <ul className="space-y-1.5 pb-1 text-muted-foreground">
            {can.map(({ key, label, description }) => <li key={key}><strong className="text-foreground">{label}:</strong> {description}</li>)}
          </ul>
        </details>
      )}
    </li>
  );
}

function Places({ query, what, icon, role, paths, empty, add }) {
  const { user } = useAuth();
  return (
    <>
      <QueryState queries={[query]} what={what}>
        {() => {
          const items = query.data.map((item) => role(item, user?.uid)).sort(byRole);
          return items.length === 0
            ? <p className="text-sm text-muted-foreground">{empty}</p>
            : <ul className={LIST}>{items.map((item) => <PlaceCard key={item.id} icon={icon} {...item} {...paths(item)} />)}</ul>;
        }}
      </QueryState>
      <Button asChild variant="outline" size="sm"><Link to={add.to}><Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />{add.label}</Link></Button>
    </>
  );
}

export default function MyArea() {
  const { user, userProfile, isPlatformAdmin, signOut } = useAuth();
  const { adopts } = useAdoption();
  const manageArea = useManageArea();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const store = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_STORE_V1);
  const help = useFeatureFlag(FEATURE_FLAG.HELP_CENTER_V1);
  const uid = user?.uid;
  const clubs = useMyClubs();
  const communities = useMyCommunities();
  const fosters = useMyFosters(uid);
  const tasksQuery = useMyShelterTasks(uid);
  const { data: invites = [] } = useMyClubInvites();
  const { data: applications = [] } = useMyApplications(uid);
  const { data: rosters = [] } = useUserVolunteerRosters(uid);
  const { data: pets = [] } = useMyPets(uid);
  const { data: events = [] } = useMyUpcomingCommunityEvents(uid);

  const placements = fosters.data ?? [];
  const tasks = (tasksQuery.data ?? []).filter(isOpenTask);
  const proposals = placements.filter((p) => p.status === 'pending').length;
  const openRequests = applications.filter((a) => !isTerminal(a.status)).length;
  const helping = rosters.filter((r) => r.status !== 'left').length;
  const ownPets = pets.filter((p) => (p?.owner_type || 'user') === 'user').length;
  const name = personName(user, userProfile, 'Seu perfil');
  const city = [userProfile?.city, userProfile?.state].filter(Boolean).join(', ');
  const loading = fosters.isLoading || tasksQuery.isLoading;

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash, placements.length, tasks.length]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-6 pb-12 sm:px-6" data-testid="my-area">
      <Seo title="Minha área — Viralata" description="Suas adoções, seus pets, seus abrigos e comunidades e sua conta." />

      <header className="flex flex-wrap items-center gap-4">
        <UserAvatar name={name} photoUrl={userProfile?.photo_url || user?.photoURL} size="lg" />
        <div className="min-w-0 flex-[1_1_12rem]">
          <p className="text-sm font-semibold text-muted-foreground">Minha área</p>
          <h1 className="break-words text-2xl font-extrabold tracking-tight sm:text-3xl">{name}</h1>
          <p className="truncate text-sm text-muted-foreground">{[user?.email, city].filter(Boolean).join(' · ')}</p>
        </div>
        <Button asChild variant="outline">
          <Link to="/onboarding?edit=1"><Pencil className="h-4 w-4" aria-hidden="true" />Editar perfil</Link>
        </Button>
      </header>

      {adopts && clubs.data?.length === 0 && <RoleIntro id="adotar" />}

      <Group id="precisa" title="Precisa de você">
        {invites.map((invite) => (
          <TeamInvite key={invite.id} invite={invite} onAccepted={() => navigate(`/organizacoes/${invite.club_id}`)} />
        ))}
        {loading && <Skeleton className="h-16 rounded-2xl" />}
        {(proposals > 0 || tasks.length > 0) && (
          <ul className={LIST}>
            {proposals > 0 && (
              <Row to="#lares-temporarios" icon={Bell} title={plural(proposals, 'proposta de lar temporário', 'propostas de lar temporário')} detail="Um abrigo espera sua resposta." />
            )}
            {tasks.length > 0 && <Row to="#tarefas" icon={ListTodo} title={plural(tasks.length, 'tarefa aberta com você', 'tarefas abertas com você')} detail="Dá para concluir aqui mesmo." />}
          </ul>
        )}
        {!loading && !invites.length && !proposals && !tasks.length && <p className="text-sm text-muted-foreground">Nada pendente agora.</p>}
      </Group>

      <Group id="voce" title="Você" hint="Só você vê esta parte.">
        <ul className={LIST}>
          {(adopts || applications.length > 0) && (
            <Row
              to="/meu-painel" icon={Heart} title="Minhas adoções"
              detail={openRequests ? plural(openRequests, 'pedido em andamento', 'pedidos em andamento') : 'Seus pedidos e os pets que você guardou.'}
            />
          )}
          {adopts
            ? <Row to="/radar" icon={Radar} title="Radar de pets" detail="Avisa quando aparece um pet do jeito que você procura." />
            : <Row to="/preferencias#adocao" icon={Heart} title="Quero adotar também" detail="A adoção está desligada na sua conta. Ligue quando quiser." />}
          <Row
            to="/meus-pets" icon={PawPrint} title="Pets que eu anunciei"
            detail={ownPets ? plural(ownPets, 'pet cadastrado por você', 'pets cadastrados por você') : 'Cadastre um pet seu que precisa de um lar.'}
          />
          {helping
            ? <Row to="/perfil/voluntario" icon={HeartHandshake} title="Meu voluntariado" detail={`Você ajuda ${plural(helping, 'abrigo', 'abrigos')}. Veja agenda, escalas e horas.`} />
            : <Row to="/voluntarios" icon={HeartHandshake} title="Ser voluntário" detail="Ajude um abrigo com passeios, transporte e eventos." />}
          {fosters.isSuccess && placements.length === 0 && (
            <Row to="/lares-temporarios" icon={Home} title="Lar temporário" detail="Cuide de um pet em casa até ele ser adotado." />
          )}
          <Row to="/chat" icon={MessageCircle} title="Conversas" detail="Suas mensagens com abrigos e pessoas." />
          {store && <Row to="/meus-pedidos" icon={ShoppingBag} title="Minhas compras" detail="Pedidos feitos às lojas dos abrigos." />}
        </ul>
      </Group>

      {(placements.length > 0 || fosters.isError) && <div id="lares-temporarios" className="scroll-mt-24"><MyFostersSection userUid={uid} /></div>}
      {tasks.length > 0 && <div id="tarefas" className="scroll-mt-24"><MyTasksSection userUid={uid} /></div>}
      {events.length > 0 && <UpcomingEventsSection userUid={uid} />}

      <Group id="abrigos" title="Meus abrigos" hint="O que você pode fazer em cada um é definido por quem administra o abrigo.">
        <Places
          query={clubs} what="seus abrigos" icon={Building2} role={shelterRole}
          paths={({ id, manages }) => ({ manageTo: manages && `/organizacoes/${id}/admin`, publicTo: `/organizacoes/${id}` })}
          empty="Você não faz parte da equipe de nenhum abrigo." add={{ to: '/entrar/abrigo', label: 'Entrar ou cadastrar abrigo' }}
        />
      </Group>

      <Group id="comunidades" title="Minhas comunidades" hint="Grupos de pessoas que você criou ou de que participa.">
        <Places
          query={communities} what="suas comunidades" icon={Users} role={communityRole}
          paths={({ id, manages }) => ({ manageTo: manages && `/comunidade/${id}${manageArea ? '/gestao' : '?tab=config'}`, publicTo: `/comunidade/${id}` })}
          empty="Você ainda não participa de nenhuma comunidade." add={{ to: '/entrar/comunidade', label: 'Entrar ou criar comunidade' }}
        />
      </Group>

      <Group id="conta" title="Conta">
        <ul className={LIST}>
          {isPlatformAdmin && <Row to="/admin" icon={Shield} title="Administração da plataforma" detail="Pessoas, abrigos, comunidades, denúncias e recursos." />}
          <Row to="/acesso" icon={Plus} title="Adicionar uma função" detail="Adotar, anunciar um pet, cuidar de um abrigo, ser voluntário." />
          <Row to="/preferencias" icon={Settings} title="Preferências" detail="Avisos, aparência, baixar seus dados e excluir conta." />
          {help && <Row to="/ajuda" icon={LifeBuoy} title="Ajuda" detail="Como usar cada parte do Viralata." />}
        </ul>
        <Button variant="ghost" onClick={handleSignOut}><LogOut className="h-4 w-4" aria-hidden="true" />Sair da conta</Button>
      </Group>
    </div>
  );
}
