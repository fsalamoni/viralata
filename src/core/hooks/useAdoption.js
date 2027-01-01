/**
 * Adotar é opcional (flag `adoption_optional_v1`): quem só cuida de um abrigo ou
 * de uma comunidade usa a conta sem feed, favoritos nem pedidos de adoção.
 *
 * `users/{uid}.adoption_enabled` só existe para quem respondeu. Sem o campo, a
 * adoção está ligada: as contas antigas continuam como estavam. É preferência de
 * uso, não permissão.
 */
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { usePlacesEnabled } from '@/core/hooks/usePlaces';

/** A pessoa já disse se quer ver pets para adotar? */
export const hasAnsweredAdoption = (profile) => typeof profile?.adoption_enabled === 'boolean';

export function useAdoption() {
  const places = usePlacesEnabled();
  const flag = useFeatureFlag(FEATURE_FLAG.ADOPTION_OPTIONAL_V1);
  const { userProfile, updateUserProfile } = useAuth();
  const optional = Boolean(places && flag);
  return {
    /** O recurso está ligado na plataforma. */
    optional,
    adopts: !optional || userProfile?.adoption_enabled !== false,
    setAdopts: (value) => updateUserProfile({ adoption_enabled: value }),
  };
}
