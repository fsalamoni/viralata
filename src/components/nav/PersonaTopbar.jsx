/**
 * @fileoverview PersonaTopbar — navegação do header (desktop) e CTAs
 * adaptados à PERSONA ATIVA, a partir da fonte única personaCapabilities.
 *
 * Montado pelo Layout SOMENTE quando a flag V4_PERSONA_ENABLED está ligada
 * (com a flag OFF o Layout mantém o NAV_ITEMS clássico) — assim
 * useActivePersona só roda quando a V4 está ativa. Resolve o pedido de
 * "topbar se adapta à persona" (ex.: só o Adotante tem Feed).
 *
 * @see docs/PERSONA_CAPABILITIES.md
 */
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LifeBuoy, User, Settings, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useActivePersona } from '@/core/hooks/useActivePersona';
import { activeNavIndex, getPersonaCapabilities } from '@/core/domain/personaCapabilities';
import { isPersonaGatewayPath } from '@/core/domain/personaGatewayRoutes';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { PERSONA_TYPE } from '@/core/domain/personas';
import { cn } from '@/core/lib/utils';

const MARKETPLACE_ITEM = { label: 'Mercado', to: '/mercado', icon: ShoppingBag };

/**
 * O marketplace da plataforma aparece para TODAS as personas menos o acesso de
 * abrigo (shelter_staff), quando a flag PLATFORM_MARKETPLACE_V1 está ligada.
 */
function useMarketplaceNavItem(activeType) {
  const flag = useFeatureFlag(FEATURE_FLAG.PLATFORM_MARKETPLACE_V1);
  return flag && activeType !== PERSONA_TYPE.SHELTER_STAFF ? MARKETPLACE_ITEM : null;
}

// Atalhos universais (toda persona precisa) — acrescentados ao menu mobile.
const UNIVERSAL_MOBILE_ITEMS = [
  { label: 'Meu perfil', to: '/perfil', icon: User },
  { label: 'Preferências', to: '/preferencias', icon: Settings },
];

/** Menu do topo no computador. */
export function NavRow({ items }) {
  const location = useLocation();
  const activeIndex = activeNavIndex(items, location);

  return (
    <nav className="hidden items-center gap-1 lg:flex" aria-label="Navegação principal">
      {items.map(({ label, to }, index) => {
        const isActive = index === activeIndex;
        return (
          <Link
            key={`${to}-${label}`}
            to={to}
            className={cn(
              'whitespace-nowrap rounded-full px-2.5 py-1.5 text-sm font-medium transition-all',
              isActive
                ? 'bg-primary text-primary-foreground shadow-[0_10px_20px_-12px_rgba(64,34,18,0.55)]'
                : 'text-foreground/70 hover:bg-secondary/70',
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Menu do botão de três linhas, no celular. */
export function NavList({ items, onNavigate }) {
  const location = useLocation();
  const activeIndex = activeNavIndex(items, location);
  return (
    <>
      {items.map(({ label, to, icon: Icon }, index) => {
        const isActive = index === activeIndex;
        return (
          <Link
            key={`${to}-${label}`}
            to={to}
            onClick={onNavigate}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2 px-3 py-2 rounded-full text-sm font-medium transition-colors',
              isActive ? 'bg-primary text-primary-foreground' : 'text-foreground/80 hover:bg-secondary/70',
            )}
          >
            {Icon ? <Icon className="w-4 h-4" /> : null}
            {label}
          </Link>
        );
      })}
    </>
  );
}

/** Nav do header (desktop) segmentada por persona. */
export function PersonaTopbarNav() {
  const { active } = useActivePersona();
  const location = useLocation();
  const marketItem = useMarketplaceNavItem(active?.type);
  // Em rotas gateway (ex.: /entrar/abrigo) o usuário ainda não entrou em um
  // escopo — não mostra a navegação escopada (Painel/Pets/Mural).
  const baseItems = isPersonaGatewayPath(location.pathname)
    ? []
    : getPersonaCapabilities(active).topbarNav || [];
  const items = marketItem && !isPersonaGatewayPath(location.pathname)
    ? [...baseItems, marketItem]
    : baseItems;
  return <NavRow items={items} />;
}

/** CTAs do header (ex.: "Cadastrar pet" só para o Doador). No celular ficam na barra de baixo: no topo, o menu saía da tela. */
export function PersonaHeaderCTAs() {
  const { active } = useActivePersona();
  const ctas = getPersonaCapabilities(active).headerCTAs || [];
  if (ctas.length === 0) return null;
  return (
    <>
      {ctas.map(({ label, to }) => (
        <Button key={to} asChild size="sm" className="hidden sm:inline-flex">
          <Link to={to}>{label}</Link>
        </Button>
      ))}
    </>
  );
}

/** Itens do menu mobile (hambúrguer) por persona + atalhos universais. */
export function PersonaMobileNav({ onNavigate }) {
  const helpEnabled = useFeatureFlag(FEATURE_FLAG.HELP_CENTER_V1);
  const { active } = useActivePersona();
  const location = useLocation();
  const marketItem = useMarketplaceNavItem(active?.type);
  // Em rotas gateway, só os atalhos universais (sem navegação escopada).
  const scopedItems = isPersonaGatewayPath(location.pathname)
    ? []
    : (getPersonaCapabilities(active).topbarNav || []);
  const items = [
    ...scopedItems,
    ...(marketItem && !isPersonaGatewayPath(location.pathname) ? [marketItem] : []),
    ...UNIVERSAL_MOBILE_ITEMS,
    ...(helpEnabled ? [{ label: 'Ajuda', to: '/ajuda', icon: LifeBuoy }] : []),
  ];
  return <NavList items={items} onNavigate={onNavigate} />;
}

export default PersonaTopbarNav;
