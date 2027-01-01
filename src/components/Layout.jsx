import React, { useState, useEffect, useRef } from 'react';
import { SkipLink } from '@/components/ui/skip-link';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays, LifeBuoy,
  PawPrint, Heart, Building2, MessageCircle, User, Menu, X, Settings,
  Shield, AlertTriangle, LogOut, Radar, Users, HeartHandshake,
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import NotificationsMenu from '@/modules/notifications/components/NotificationsMenu';
import { Button } from '@/components/ui/button';
import SwUpdateBanner from '@/components/SwUpdateBanner';
import BrandMark from '@/components/BrandMark';
import { useSiteText } from '@/core/lib/appearanceStore';
import AdminEntryBar from '@/components/AdminEntryBar';
import OfflineBanner from '@/components/OfflineBanner';
import RouteErrorBoundary from '@/components/RouteErrorBoundary';
import LegalFooter, { useLegalFooterHeight } from '@/components/LegalFooter';
import BottomTabBar, { useBottomTabBarHeight } from '@/components/BottomTabBar';
import PersonaBottomTabBar from '@/components/PersonaBottomTabBar';
import PersonaSwitcher from '@/components/PersonaSwitcher';
import ShelterPicker from '@/components/ShelterPicker';
import VolunteerShelterPicker from '@/components/VolunteerShelterPicker';
import { useUiPreferences, BOTTOM_TAB_MODES, TOPBAR_MODES, FOOTER_MODES } from '@/core/hooks/useUiPreferences';
import { logger } from '@/core/lib/logger';
import { personaEntryRoute } from '@/core/domain/personas';
import { PersonaTopbarNav, PersonaHeaderCTAs, PersonaMobileNav } from '@/components/nav/PersonaTopbar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import AccountMenuItems from '@/components/nav/AccountMenuItems';
import { PlaceBottomBar, PlaceMobileNav, PlaceTopNav } from '@/components/nav/PlaceNav';
import PlaceSwitcher from '@/components/nav/PlaceSwitcher';
import { usePlacesEnabled } from '@/core/hooks/usePlaces';
import ThemeMenu from '@/components/ThemeMenu';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/core/lib/utils';
import { usePlatformSettings, useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';

const STANDALONE_PAGES = ['Home', 'Login', 'OnboardingQuestionnaire'];

// Pill nav central do header desktop — só os 4 destinos do protótipo
// (Feed / Organizações / Comunidade / Chat). "Meus Pets" mora só no menu do
// avatar, como especificado no handoff.
const NAV_ITEMS = [
  { label: 'Pets', icon: PawPrint, to: '/feed' },
  { label: 'Abrigos', icon: Building2, to: '/organizacoes', auth: true },
  { label: 'Voluntários', icon: HeartHandshake, to: '/voluntarios' },
  { label: 'Comunidade', icon: Users, to: '/comunidade' },
  { label: 'Eventos', icon: CalendarDays, to: '/eventos' },
  { label: 'Conversas', icon: MessageCircle, to: '/chat', auth: true },
];

// Menu mobile (hambúrguer) reaproveita o pill nav e soma os atalhos que no
// desktop vivem só no menu do avatar, já que o mobile não tem esse menu.
// BUG ALTO-NAV-11 (2026-07-20): agora inclui /perfil, /preferencias, /radar
// (antes só tinha /meus-pets — user mobile perdia acesso a essas rotas).
const MOBILE_MENU_EXTRA_ITEMS = [
  { label: 'Meu perfil', icon: User, to: '/perfil', auth: true },
  { label: 'Minhas adoções', icon: Heart, to: '/meu-painel', auth: true },
  { label: 'Meus pets', icon: PawPrint, to: '/meus-pets', auth: true },
  { label: 'Radar de pets', icon: Radar, to: '/radar', auth: true },
  { label: 'Preferências', icon: Settings, to: '/preferencias', auth: true },
];

export default function Layout({ children, currentPageName }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, userProfile, isAuthenticated, isLoadingAuth, isPlatformAdmin, signOut } = useAuth();
  const { settings } = usePlatformSettings();
  const t = useSiteText();
  // V4 (2026-08-03): flag global V4 personas
  const v4PersonaEnabled = useFeatureFlag(FEATURE_FLAG.V4_PERSONA_ENABLED);
  const places = usePlacesEnabled();
  const helpEnabled = useFeatureFlag(FEATURE_FLAG.HELP_CENTER_V1);
  const storeEnabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_STORE_V1);
  const [uiPrefs] = useUiPreferences();
  const [mobileOpen, setMobileOpen] = useState(false);

  // V3 (TASK-V3-UI-6): padding-bottom dinâmico = SOMA das alturas reais
  // de BottomTabBar (mobile) + LegalFooter (desktop).
  // Mobile: só BottomTabBar é fixed
  // Desktop: só LegalFooter é fixed (BottomTabBar tem md:hidden)
  // Assim o <main> NUNCA rola por trás de uma barra fixa.
  const bottomTabMode = uiPrefs?.bottomTabBarMode || BOTTOM_TAB_MODES.FIXED;
  const bottomTabHeight = useBottomTabBarHeight(bottomTabMode);
  const footerMode = uiPrefs?.footerMode || FOOTER_MODES.FIXED;
  const footerHeight = useLegalFooterHeight(footerMode);
  const mainPaddingBottom = {
    // Mobile: padding = bottomTabHeight (BottomTabBar)
    // Desktop: padding = footerHeight (LegalFooter)
    // O navegador escolhe via @media (CSS) qual aplicar
    paddingBottom: `max(${bottomTabHeight}px, ${footerHeight}px, 5rem)`,
  };

  // V3 (TASK-V3-UI-5-FIX): topbar respeita topBarMode (FIXED/AUTOHIDE/HIDDEN).
  // FIXED (default) = sempre visível, sticky no topo.
  // AUTOHIDE = aparece com scroll-up, some com scroll-down.
  // HIDDEN = não renderiza.
  const topBarMode = uiPrefs?.topBarMode || TOPBAR_MODES.FIXED;
  const [topBarVisible, setTopBarVisible] = useState(true);
  const lastScrollYForTop = useRef(0);
  useEffect(() => {
    if (topBarMode !== TOPBAR_MODES.AUTOHIDE) {
      setTopBarVisible(true);
      return undefined;
    }
    const handleScroll = () => {
      const currentY = window.scrollY;
      const delta = currentY - lastScrollYForTop.current;
      if (Math.abs(delta) > 4) {
        setTopBarVisible(delta < 0);
      }
      lastScrollYForTop.current = currentY;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [topBarMode]);

  if (STANDALONE_PAGES.includes(currentPageName)) {
    return <>{children}</>;
  }

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  const displayName = userProfile?.full_name || user?.displayName || user?.email || 'Usuário';
  const photoURL = userProfile?.photo_url || user?.photoURL;
  const initials = displayName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <div className="arena-page min-h-screen flex flex-col">
      {/* Header — V3 (TASK-V3-UI-5-FIX): respeita topBarMode.
          FIXED (default) = sticky top-0 sempre visível.
          AUTOHIDE = translate-y-0/[-100%] com scroll up/down.
          HIDDEN = não renderiza. */}
      {topBarMode !== TOPBAR_MODES.HIDDEN && (
        <header
          className={cn(
            'sticky top-0 z-50 border-b border-border/70 bg-background/80 backdrop-blur-xl',
            topBarMode === TOPBAR_MODES.AUTOHIDE && cn(
              'transition-transform duration-200 ease-out',
              topBarVisible ? 'translate-y-0' : '-translate-y-full',
            ),
          )}
          data-top-bar-mode={topBarMode}
        >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 safe-px sm:px-6">
          {/* Logo */}
          <Link to="/" aria-label="Viralata, início" className="flex items-center gap-2 flex-shrink-0 group">
            <BrandMark className="h-9 w-9">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,hsl(var(--primary))_0%,hsl(var(--highlight))_100%)] text-white shadow-[0_10px_24px_-12px_rgba(64,34,18,0.6)] transition-transform group-hover:-rotate-6">
                <PawPrint className="w-5 h-5" />
              </span>
            </BrandMark>
            <span className="hidden text-lg font-bold text-primary sm:inline">Viralata</span>
          </Link>

          {/* Nav Desktop — adaptada à persona quando a V4 está ligada;
              caso contrário, o NAV_ITEMS clássico (mesmo p/ todos). */}
          {places && <PlaceTopNav />}
          {!places && v4PersonaEnabled && <PersonaTopbarNav />}
          {!v4PersonaEnabled && (
            <nav className="hidden items-center gap-1 lg:flex">
              {NAV_ITEMS.filter((item) => !item.auth || isAuthenticated).map(({ label, to }) => (
                <Link
                  key={to}
                  to={to}
                  className={cn(
                    'whitespace-nowrap rounded-full px-2.5 py-1.5 text-sm font-medium transition-all',
                    location.pathname.startsWith(to)
                      ? 'bg-primary text-primary-foreground shadow-[0_10px_20px_-12px_rgba(64,34,18,0.55)]'
                      : 'text-foreground/70 hover:bg-secondary/70'
                  )}
                >
                  {label}
                </Link>
              ))}
            </nav>
          )}

          {/* Ações direita */}
          <div className="flex min-w-0 items-center gap-2">
            {places && isAuthenticated && <PlaceSwitcher />}
            {/* V4 (2026-08-03): controles de persona no TopBar. Montados
                SÓ com a flag mestre V4_PERSONA_ENABLED ligada — assim, com
                a V4 desligada (default), nenhum hook/query de persona roda
                (ex.: useUserVolunteerRosters não dispara para todo usuário).
                Cada componente ainda self-gate na sua própria sub-flag. */}
            {v4PersonaEnabled && !places && (
              <>
                {/* PersonaSwitcher — aparece só se user tem 2+ personas. */}
                <PersonaSwitcher
                  onSelectPersona={(p) => {
                    // Trocar de persona MUDA a experiência: navega para a
                    // home da persona — OU para o onboarding dela se ainda
                    // não estiver completo (Fatia D). O setActive já foi
                    // feito pelo PersonaSwitcher antes deste callback.
                    logger.info('[Layout] persona switched:', p.type);
                    const dest = personaEntryRoute(p);
                    if (dest) navigate(dest);
                  }}
                  onAddPersona={() => navigate('/acesso')}
                />
                {/* ShelterPicker — seletor de abrigo (multi-club Q17) */}
                <ShelterPicker />
                {/* VolunteerShelterPicker — seletor de abrigo (multi-roster Q18) */}
                <VolunteerShelterPicker />
              </>
            )}
            {/* Com os lugares, o tema de quem entrou fica no menu da conta. */}
            {!(places && isAuthenticated) && <ThemeMenu />}
            {isAuthenticated ? (
              <>
                {/* CTA do header: adaptado à persona quando a V4 está ligada
                    (ex.: "Cadastrar pet" só para Doador); clássico caso off. */}
                {v4PersonaEnabled && !places && <PersonaHeaderCTAs />}
                {!v4PersonaEnabled && (
                  <Button asChild size="sm" className="hidden sm:inline-flex">
                    <Link to="/pets/new">{t('pets.botao_topo', settings.ui_labels.header_create_pet_cta)}</Link>
                  </Button>
                )}

                {/* Avisos */}
                <NotificationsMenu />

                {/* Avatar / Menu */}
                <DropdownMenu modal={!places}>
                  <DropdownMenuTrigger asChild>
                    <button aria-label="Sua conta" className="flex shrink-0 items-center gap-2 rounded-full focus:outline-none focus:ring-2 focus:ring-ring">
                      <Avatar className="w-8 h-8 ring-2 ring-white">
                        <AvatarImage src={photoURL} />
                        <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                      </Avatar>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className={places ? 'max-h-[80vh] w-64 overflow-y-auto' : 'w-52'}>
                    <div className="px-3 py-2">
                      <p className="text-sm font-medium truncate">{displayName}</p>
                      <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                    </div>
                    <DropdownMenuSeparator />
                    {places ? <AccountMenuItems onSignOut={handleSignOut} /> : (
                      <>
                        <DropdownMenuItem asChild>
                          <Link to="/perfil" className="flex items-center gap-2 cursor-pointer">
                            <User className="w-4 h-4" /> Meu perfil
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link to="/meu-painel" className="flex items-center gap-2 cursor-pointer">
                            <Heart className="w-4 h-4" /> Minhas adoções
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link to="/meus-pets" className="flex items-center gap-2 cursor-pointer">
                            <PawPrint className="w-4 h-4" /> Meus pets
                          </Link>
                        </DropdownMenuItem>
                        {storeEnabled && (
                          <DropdownMenuItem asChild>
                            <Link to="/meus-pedidos" className="flex items-center gap-2 cursor-pointer">
                              <ShoppingBag className="w-4 h-4" /> Minhas compras
                            </Link>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem asChild>
                          <Link to="/radar" className="flex items-center gap-2 cursor-pointer">
                            <Radar className="w-4 h-4" /> Radar de pets
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link to="/preferencias" className="flex items-center gap-2 cursor-pointer">
                            <Settings className="w-4 h-4" /> Preferências
                          </Link>
                        </DropdownMenuItem>
                        {helpEnabled && (
                          <DropdownMenuItem asChild>
                            <Link to="/ajuda" className="flex items-center gap-2 cursor-pointer">
                              <LifeBuoy className="w-4 h-4" /> Ajuda
                            </Link>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem asChild>
                          <Link to="/denuncias/nova" className="flex items-center gap-2 cursor-pointer text-destructive">
                            <AlertTriangle className="w-4 h-4" /> Fazer denúncia
                          </Link>
                        </DropdownMenuItem>
                        {isPlatformAdmin && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem asChild>
                              <Link to="/admin" className="flex items-center gap-2 cursor-pointer text-accent">
                                <Shield className="w-4 h-4" /> Administração
                              </Link>
                            </DropdownMenuItem>
                          </>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={handleSignOut} className="flex items-center gap-2 cursor-pointer text-destructive">
                          <LogOut className="w-4 h-4" /> Sair
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : !isLoadingAuth && (
              <Button asChild size="sm">
                <Link to="/login">Entrar</Link>
              </Button>
            )}

            {/* Celular e tablet: o menu completo só cabe a partir de lg */}
            <button
              className="lg:hidden p-1.5 rounded-full hover:bg-secondary/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-menu"
              aria-label={mobileOpen ? 'Fechar menu de navegação' : 'Abrir menu de navegação'}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        {mobileOpen && (
          <div
            id="mobile-nav-menu"
            role="navigation"
            aria-label="Menu principal"
            className="lg:hidden border-t border-border/70 bg-background/95 backdrop-blur-xl px-4 py-3 space-y-1 safe-px"
          >
            {places && <PlaceMobileNav onNavigate={() => setMobileOpen(false)} />}
            {!places && v4PersonaEnabled && <PersonaMobileNav onNavigate={() => setMobileOpen(false)} />}
            {!v4PersonaEnabled && (
              [...NAV_ITEMS, ...MOBILE_MENU_EXTRA_ITEMS].filter((item) => !item.auth || isAuthenticated).map(({ label, icon: Icon, to }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  aria-current={location.pathname.startsWith(to) ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-2 px-3 py-2 rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    location.pathname.startsWith(to)
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground/80 hover:bg-secondary/70'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </Link>
              ))
            )}
          </div>
        )}
      </header>
      )}

      {/* Skip link */}
      <SkipLink targetId="main-content" />

      {/* Main — V3 (TASK-V3-UI-4/5): padding-bottom dinâmico = altura da
          BottomTabBar. padding-top dinâmico = altura da topBar (se
          HIDDEN, 0). Isso garante que o conteúdo da página se encerre
          na linha SUPERIOR da barra inferior quando "sempre visível" está
          ativo, sem rolar por trás dela. E o conteúdo começa logo abaixo
          da topbar (que é sticky). */}
      <main
        id="main-content"
        className="flex-1 relative"
        style={mainPaddingBottom}
      >
        <OfflineBanner />
        <AdminEntryBar />
        <RouteErrorBoundary path={location.pathname}>{children}</RouteErrorBoundary>
      </main>

      {/* Banner de nova versão disponível — avisa o usuário quando o PWA
          detecta um deploy novo. Sem isso, mobile fica preso no bundle
          antigo mesmo com skipWaiting+clientsClaim. */}
      <SwUpdateBanner />

      {/* Bottom tab bar (mobile, autenticado) — TASK-V3-UI-4
          Componente dedicado com 3 modos (FIXED/AUTOHIDE/HIDDEN) que
          respeita a preferência visual do usuário em todos os viewports
          (TASK-V3-UI-5-FIX: removido md:hidden para que FIXED apareça
          também em desktop).
          V4 (2026-08-03): PersonaBottomTabBar é o contextual por persona.
          Se a flag V4_PERSONA_ENABLED estiver OFF, renderiza o BottomTabBar
          legacy. */}
      {places && <PlaceBottomBar />}
      {!places && (v4PersonaEnabled ? <PersonaBottomTabBar /> : <BottomTabBar />)}

      {/* Rodapé com links legais. TASK-051: links exigidos pelo Guia
          de Implementação Legal v2 (10/07/2026) §5. TASK-401: agora
          respeita a preferência do usuário (footerMode: fixed/autohide/hidden)
          e se oculta quando SHELTER_LEGAL_TERMS_V1 está OFF.
          TASK-V3-UI-6: em DESKTOP, FIXED = `fixed bottom-0` (igual BottomTabBar
          no mobile) para que a barra fique sempre visível na tela. */}
      <LegalFooter />
    </div>
  );
}
