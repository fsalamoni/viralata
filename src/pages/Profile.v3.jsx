/**
 * @fileoverview PROFILE V3 — redesign completo no padrão DS-V2.
 *
 * V3 (TASK-V3-PROFILE): implementação do zero, sem aproveitar o JSX do V1.
 * Flag: V3_PAGE_PROFILE (default OFF, gated via React.lazy).
 *
 * Decisões:
 *  - D-PROFILE-V3-01: tabs sticky no topo (mobile) com offset pra topbar
 *  - D-PROFILE-V3-02: 5 abas (Visão Geral / Voluntário / Adoções / Eventos / Privacidade)
 *  - D-PROFILE-V3-03: hero com avatar grande + 4 stat cards horizontais
 *  - D-PROFILE-V3-04: usa componentes do V1 via props (não duplica lógica)
 *  - D-PROFILE-V3-05: empty state claro em cada aba ("Você ainda não...")
 *  - D-PROFILE-V3-06: a11y — Tabs Radix + aria-labels
 *  - D-PROFILE-V3-07: dark mode com tokens DS-V2
 *
 * @see docs/V3_PROFILE_QUESTIONS.md
 * @see docs/REGENCY_PROFILE_V3.md
 * @see .harness/v3-redesign/DIRECTIVE.md
 */
import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  User, Heart, Calendar, Shield, Edit, Award, ChevronRight, Bell, Download, Trash2, Star, CheckSquare,
} from 'lucide-react';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useConfirm } from '@/components/ui/confirm-provider';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Seo } from '@/components/Seo';
import { UserAvatar } from '@/components/ui/user-avatar';
import { AppearanceSettings } from '@/components/AppearanceSettings';
import { VolunteerSection } from '@/modules/shelter/components/VolunteerSection';
import { MyAdoptionsSection } from '@/modules/shelter/components/MyAdoptionsSection';
import { MyFostersSection } from '@/modules/shelter/components/MyFostersSection';
import { MyTasksSection } from '@/modules/shelter/components/MyTasksSection';
import { CrossRosterSection } from '@/modules/shelter/components/CrossRosterSection';
import { UpcomingEventsSection } from '@/modules/communities/components/UpcomingEventsSection';
import { useFavoriteIds } from '@/modules/pets/hooks/useFavorites';
import { useMyApplications } from '@/modules/shelter/hooks/useAdoptionApplications';
import { useMyShelterTasks } from '@/modules/shelter/hooks/useShelterTasks';
import { useUserVolunteerRosters } from '@/modules/shelter/hooks/useVolunteerProfile';
import { exportMyData, downloadDataExport } from '@/core/services/dataExportService';
import { deleteMyAccount } from '@/core/services/deleteAccountService';
import { toast } from 'sonner';

// ============================================================================
// DATA
// ============================================================================

const STAT_CARDS = [
  { key: 'adoptions', label: 'Pedidos de adoção', icon: Heart, to: '/perfil#adocoes' },
  { key: 'favorites', label: 'Pets favoritos', icon: Star, to: '/meu-painel#favoritos' },
  { key: 'tasks', label: 'Tarefas com você', icon: CheckSquare, to: '/perfil#tarefas' },
  { key: 'shelters', label: 'Abrigos como voluntário', icon: Award, to: '/perfil/voluntario' },
];

const TABS = ['overview', 'volunteer', 'adoptions', 'events', 'privacy'];
/** Âncoras usadas em links de outras telas: abrem a aba onde a seção mora. */
const HASH_TAB = { adocoes: 'adoptions', tarefas: 'adoptions', 'lares-temporarios': 'adoptions', 'excluir-conta': 'privacy' };

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

// ============================================================================
// HOOKS AUXILIARES
// ============================================================================

/** Números do topo: as mesmas consultas das seções da página, sem leitura extra. */
function useProfileStats(uid) {
  const applications = useMyApplications(uid);
  const favorites = useFavoriteIds();
  const tasks = useMyShelterTasks(uid);
  const rosters = useUserVolunteerRosters(uid);
  return {
    isLoading: [applications, favorites, tasks, rosters].some((q) => q.isLoading),
    stats: {
      adoptions: applications.data?.length ?? 0,
      favorites: favorites.data?.length ?? 0,
      tasks: tasks.data?.length ?? 0,
      shelters: (rosters.data ?? []).filter((v) => v.status === 'active').length,
    },
  };
}

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

function ProfileHero({ user, isVolunteer, reduce }) {
  const fullName = user?.displayName || user?.email?.split('@')[0] || 'Usuário';
  const email = user?.email || '';

  return (
    <section
      aria-labelledby="profile-hero-title"
      className="arena-panel-strong relative overflow-hidden rounded-2xl p-6 sm:p-8"
    >
      <motion.div
        initial="hidden"
        animate="show"
        variants={reduce ? undefined : stagger}
        className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7"
      >
        <motion.div variants={fadeUp} className="relative flex-shrink-0">
          <UserAvatar name={fullName} photoUrl={user?.photoURL} size="lg" className="ring-4 ring-white/30" />
        </motion.div>
        <div className="flex-1 min-w-0">
          <motion.div variants={fadeUp} className="flex flex-wrap items-center gap-2">
            <h1 id="profile-hero-title" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {fullName}
            </h1>
            {isVolunteer && (
              <Badge variant="secondary" className="bg-white/20 text-white border-0">
                <Award className="mr-1 h-3 w-3" aria-hidden="true" />
                Voluntário
              </Badge>
            )}
          </motion.div>
          <motion.p variants={fadeUp} className="mt-1 text-sm text-white/80">
            {email}
          </motion.p>
          <motion.div variants={fadeUp} className="mt-3 flex flex-wrap gap-2">
            <Button asChild size="sm" variant="secondary" className="bg-white/20 text-white hover:bg-white/30 border-0">
              <Link to="/onboarding?edit=1">
                <Edit className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                Editar perfil
              </Link>
            </Button>
            <Button asChild size="sm" variant="ghost" className="text-white hover:bg-white/20">
              <Link to="/feed">
                <Heart className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                Ver pets
              </Link>
            </Button>
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
}

function StatsRow({ stats, loading, reduce }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STAT_CARDS.map((s) => (
          <div key={s.key} className="rounded-xl border border-border bg-card p-4">
            <Skeleton className="h-5 w-5" />
            <Skeleton className="mt-2 h-7 w-12" />
            <Skeleton className="mt-1 h-3 w-full" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={reduce ? undefined : stagger}
      className="grid grid-cols-2 gap-3 sm:grid-cols-4"
    >
      {STAT_CARDS.map((card) => {
        const Icon = card.icon;
        const value = stats?.[card.key] ?? 0;
        return (
          <motion.div key={card.key} variants={fadeUp}>
            <Link
              to={card.to}
              className="block h-full rounded-xl border border-border bg-card p-4 transition-shadow hover:shadow-md"
            >
              <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
              <span className="mt-2 block text-2xl font-extrabold text-foreground">{value}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{card.label}</span>
            </Link>
          </motion.div>
        );
      })}
    </motion.div>
  );
}

function OverviewTab({ reduce }) {
  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={reduce ? undefined : stagger}
      className="space-y-5"
    >
      <motion.section variants={fadeUp} className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-bold text-foreground">Notificações</h2>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Receba alertas de pets compatíveis, mensagens de abrigos e atualizações de
          adoções em andamento. Configurável no menu de preferências.
        </p>
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link to="/preferencias">
            Configurar notificações
            <ChevronRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </motion.section>
    </motion.div>
  );
}

function PrivacyTab({ user, reduce }) {
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { confirm } = useConfirm();

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await exportMyData(user.uid);
      downloadDataExport(data);
      if (data.nao_incluido.length) toast.warning('Arquivo baixado, mas algumas partes não vieram. Tente de novo mais tarde.');
      else toast.success('Arquivo baixado.');
    } catch (err) {
      console.error('Export falhou:', err);
      toast.error('Não foi possível exportar agora. Tente de novo em instantes.');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    const ok = await confirm({
      title: 'Excluir sua conta?',
      description: 'Não dá para desfazer. Seu nome, foto, contatos e cidade são apagados e você perde o acesso aos seus pedidos de adoção.',
      confirmLabel: 'Sim, excluir minha conta',
      cancelLabel: 'Cancelar',
      destructive: true,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await deleteMyAccount(user);
      await signOut();
      navigate('/');
    } catch (err) {
      console.error('Delete account failed:', err);
      toast.error({
        'auth/requires-recent-login': 'Por segurança, saia da conta, entre de novo e repita a exclusão em seguida. Nada foi apagado ainda.',
        'account/only-shelter-admin': `${err.message} Antes de excluir a conta, passe a administração a outra pessoa na equipe do abrigo ou exclua o abrigo nas configurações dele. Nada foi apagado ainda.`,
      }[err?.code] || 'Não foi possível excluir a conta. Tente de novo.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={reduce ? undefined : stagger}
      className="space-y-5"
    >
      <motion.section variants={fadeUp} className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <h2 className="mb-4 text-base font-bold text-foreground">Aparência</h2>
        <AppearanceSettings />
      </motion.section>

      <motion.section variants={fadeUp} className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Download className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-base font-bold text-foreground">Seus dados</h2>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Baixe um arquivo com o que guardamos sobre você: perfil, adoções, mensagens,
          avaliações e configurações.
        </p>
        <Button onClick={handleExport} disabled={exporting} size="sm" className="mt-3">
          {exporting ? 'Preparando…' : 'Baixar meus dados'}
        </Button>
      </motion.section>

      <motion.section id="excluir-conta" variants={fadeUp} className="scroll-mt-32 rounded-xl border border-destructive/30 bg-destructive/[0.04] p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
          <h2 className="text-base font-bold text-destructive">Excluir conta</h2>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Não dá para desfazer. Seu nome, foto, contatos e cidade são apagados na hora. O que você
          publicou ou combinou com outras pessoas pode continuar aparecendo para elas.
        </p>
        <Button onClick={handleDeleteAccount} disabled={deleting} variant="destructive" size="sm" className="mt-3">
          <Trash2 className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
          {deleting ? 'Excluindo...' : 'Excluir conta permanentemente'}
        </Button>
      </motion.section>
    </motion.div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-40 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0,1,2,3].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
      <Skeleton className="h-12 w-full rounded-lg" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

// ============================================================================
// PAGE
// ============================================================================

export default function ProfileV3() {
  const reduce = useReducedMotion();
  const { user, isLoadingAuth } = useAuth();
  const { hash } = useLocation();
  const [activeTab, setActiveTab] = useState('overview');

  // Stats do Firestore
  const { stats, isLoading: statsLoading } = useProfileStats(user?.uid);

  // Links como /perfil#adocoes abrem a aba certa e rolam até a seção.
  useEffect(() => {
    const id = hash.slice(1);
    const tab = HASH_TAB[id] || (TABS.includes(id) ? id : null);
    if (!tab || !user) return undefined;
    setActiveTab(tab);
    const timer = setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 300);
    return () => clearTimeout(timer);
  }, [hash, user]);

  // Skeleton se carregando auth
  if (isLoadingAuth) {
    return <ProfileSkeleton />;
  }

  // Não autenticado
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center">
        <User className="mx-auto h-12 w-12 text-muted-foreground" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-extrabold text-foreground">Você não está logado</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Entre para acessar seu perfil, adoções e configurações.
        </p>
        <Button asChild className="mt-6">
          <Link to="/login">Entrar</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="arena-page mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8" data-testid="profile-page">
      <Seo
        title="Meu perfil — Viralata"
        description="Gerencie seu perfil, adoções, atividades de voluntário e configurações de privacidade."
      />

      <ProfileHero user={user} isVolunteer={stats.shelters > 0} reduce={reduce} />

      <div className="mt-6">
        <StatsRow stats={stats} loading={statsLoading} reduce={reduce} />
      </div>

      {/* Tabs sticky no topo (mobile-first) */}
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="mt-6"
      >
        <div className="sticky top-[64px] z-30 -mx-4 border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:-mx-6 sm:px-6">
          <TabsList className="flex w-full justify-start gap-1 overflow-x-auto bg-transparent p-0 scrollbar-hide">
            <TabsTrigger value="overview" className="rounded-b-none data-[state=active]:border-b-2 data-[state=active]:border-primary">
              <User className="mr-2 h-4 w-4" aria-hidden="true" />
              Visão geral
            </TabsTrigger>
            <TabsTrigger value="volunteer" className="rounded-b-none data-[state=active]:border-b-2 data-[state=active]:border-primary">
              <Award className="mr-2 h-4 w-4" aria-hidden="true" />
              Voluntário
            </TabsTrigger>
            <TabsTrigger value="adoptions" className="rounded-b-none data-[state=active]:border-b-2 data-[state=active]:border-primary">
              <Heart className="mr-2 h-4 w-4" aria-hidden="true" />
              Adoções
            </TabsTrigger>
            <TabsTrigger value="events" className="rounded-b-none data-[state=active]:border-b-2 data-[state=active]:border-primary">
              <Calendar className="mr-2 h-4 w-4" aria-hidden="true" />
              Eventos
            </TabsTrigger>
            <TabsTrigger value="privacy" className="rounded-b-none data-[state=active]:border-b-2 data-[state=active]:border-primary">
              <Shield className="mr-2 h-4 w-4" aria-hidden="true" />
              Privacidade
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="mt-5">
          <OverviewTab reduce={reduce} />
        </TabsContent>

        <TabsContent value="volunteer" className="mt-5">
          {user?.uid ? (
            <VolunteerSection />
          ) : (
            <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
              Faça login para acessar o painel de voluntário.
            </div>
          )}
        </TabsContent>

        <TabsContent value="adoptions" className="mt-5 space-y-5">
          {user?.uid ? (
            <>
              <MyAdoptionsSection userUid={user.uid} />
              <div id="tarefas" className="scroll-mt-32"><MyTasksSection userUid={user.uid} /></div>
              <div id="lares-temporarios" className="scroll-mt-32"><MyFostersSection userUid={user.uid} /></div>
              <CrossRosterSection userUid={user.uid} />
            </>
          ) : (
            <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
              Faça login para ver suas adoções.
            </div>
          )}
        </TabsContent>

        <TabsContent value="events" className="mt-5">
          <UpcomingEventsSection userUid={user.uid} />
        </TabsContent>

        <TabsContent value="privacy" className="mt-5">
          <PrivacyTab user={user} reduce={reduce} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
