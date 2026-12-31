import { WifiOff } from 'lucide-react';
import { useOfflineDetector } from '@/core/hooks/useOfflineDetector';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';

/**
 * Faixa "sem conexão" no topo do conteúdo (flag OFFLINE_BANNER_V1). O React
 * Query refaz as consultas sozinho quando a rede volta. Ideia portada de
 * fsalamoni/pickleball.
 */
export default function OfflineBanner() {
  const enabled = useFeatureFlag(FEATURE_FLAG.OFFLINE_BANNER_V1);
  const { isOffline } = useOfflineDetector();
  return (
    <div role="status" aria-live="polite">
      {enabled && isOffline && (
        <p className="flex items-center justify-center gap-2 bg-highlight/25 px-4 py-2 text-center text-xs font-semibold text-highlight-foreground dark:text-highlight">
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Você está sem conexão. O que aparece aqui pode estar desatualizado.
        </p>
      )}
    </div>
  );
}
