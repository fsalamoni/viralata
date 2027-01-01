/** Cargos-modelo e cadastros abertos, como a administração deixou (flag `admin_roles_v1`). */
import { DEFAULT_ROLES } from '@/core/domain/roles';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag, usePlatformSettings } from '@/core/lib/FeatureFlagsContext';

/** @returns {{ enabled: boolean, presets: Array, canCreate: { clubs: boolean, communities: boolean } }} */
export function useRoles() {
  const enabled = useFeatureFlag(FEATURE_FLAG.ADMIN_ROLES_V1);
  const { settings } = usePlatformSettings();
  const { isPlatformAdmin } = useAuth();
  const { presets, open } = settings?.roles || DEFAULT_ROLES;
  const all = !enabled || isPlatformAdmin;
  return {
    enabled,
    presets: enabled ? presets : [],
    canCreate: { clubs: all || open.clubs, communities: all || open.communities },
  };
}
