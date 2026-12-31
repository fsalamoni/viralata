/** Mercado (`/mercado`): produtos de todas as lojas publicadas. Atrás de `PLATFORM_MARKETPLACE_V1`. */
import { Navigate } from 'react-router-dom';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useArenaPageClasses } from '@/core/lib/useArenaPageClasses';
import { useMarket } from '@/modules/shelter/hooks/useShelterStore';
import { QueryState } from '@/modules/shelter/components/operations/shared';
import StoreShelf from '@/modules/shelter/components/store/StoreShelf';

export default function MarketplacePage() {
  const enabled = useFeatureFlag(FEATURE_FLAG.PLATFORM_MARKETPLACE_V1);
  const wrapperClass = useArenaPageClasses('arena-page mx-auto max-w-6xl px-5 py-6 pb-12 space-y-6');
  const market = useMarket(enabled);

  if (!enabled) return <Navigate to="/organizacoes" replace />;
  return (
    <div className={wrapperClass}>
      <header>
        <h1 className="text-2xl font-extrabold text-foreground">Mercado</h1>
        <p className="text-sm text-muted-foreground">Produtos das lojas dos abrigos. O dinheiro vai direto para quem cuida dos animais.</p>
      </header>
      <QueryState queries={[market]} what="os produtos">{() => <StoreShelf market products={market.data} />}</QueryState>
    </div>
  );
}
