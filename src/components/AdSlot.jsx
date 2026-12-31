/**
 * Anúncio de uma rede (AdSense, Adsterra ou HTML próprio), configurado em
 * platform_settings/global (adProvider e adConfig).
 *
 * Sem rede configurada não ocupa lugar: uma caixa vazia no meio da lista de
 * pets só atrapalha. Banner de parceiro é outra coisa: PartnerBanner.
 */
import { useEffect, useRef } from 'react';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useAdProvider } from '@/core/ads/useAdProvider';

export default function AdSlot(props) {
  return useFeatureFlag(FEATURE_FLAG.AD_SLOTS) ? <NetworkAd {...props} /> : null;
}

function NetworkAd({ slotId = 'default', className = '' }) {
  const { provider, providerId, config, enabled, loading } = useAdProvider();
  const boxRef = useRef(null);
  const show = !loading && enabled && providerId !== 'none';

  useEffect(() => {
    if (show) provider.render(boxRef.current, { ...config.adConfig, slotId });
  }, [show, provider, config, slotId]);

  if (!show) return null;
  return (
    <aside aria-label="Publicidade" className={className} data-ad-slot={slotId} data-ad-provider={providerId}>
      <p className="mb-1 text-xs text-muted-foreground">Publicidade</p>
      <div ref={boxRef} />
    </aside>
  );
}
