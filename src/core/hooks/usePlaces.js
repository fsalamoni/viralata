/** Os lugares da pessoa e em qual deles ela está agora. Ver `core/domain/places.js`. */
import { useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { buildPlaces, placeOf } from '@/core/domain/places';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useMyCommunities } from '@/modules/communities/hooks/useCommunities';
import { useMyClubs } from '@/modules/organizations/hooks/useClubs';

const lastKey = (uid) => `viralata:last_place:${uid}`;

/** Os lugares valem junto com os perfis de uso, que são a base deles. */
export function usePlacesEnabled() {
  const personas = useFeatureFlag(FEATURE_FLAG.V4_PERSONA_ENABLED);
  const places = useFeatureFlag(FEATURE_FLAG.PLACES_V1);
  return Boolean(personas && places);
}

/** Gestão em telas próprias, separadas das públicas (flag `manage_area_v1`). */
export function useManageArea() {
  const places = usePlacesEnabled();
  const manage = useFeatureFlag(FEATURE_FLAG.MANAGE_AREA_V1);
  return Boolean(places && manage);
}

/** @param {{ enabled?: boolean }} [options] desligado, não consulta nada. */
export function usePlaces({ enabled = true } = {}) {
  const { pathname } = useLocation();
  const { user, isPlatformAdmin, isLoadingAuth } = useAuth();
  const uid = user?.uid;
  const manageArea = useManageArea();
  const on = Boolean(enabled && uid);
  const { data: clubs, isLoading: loadingClubs } = useMyClubs({ enabled: on });
  const { data: communities, isLoading: loadingCommunities } = useMyCommunities({ enabled: on });
  const places = useMemo(
    () => buildPlaces({ uid, clubs, communities, isPlatformAdmin, manageArea }),
    [uid, clubs, communities, isPlatformAdmin, manageArea],
  );
  return {
    places,
    current: placeOf(places, pathname),
    signedIn: Boolean(uid),
    isLoading: Boolean(isLoadingAuth || (on && (loadingClubs || loadingCommunities))),
  };
}

export function readLastPlace(uid) {
  try { return window.localStorage.getItem(lastKey(uid)); } catch { return null; }
}

/** Guarda neste aparelho o lugar aberto, para `/` voltar a ele. */
export function useRememberPlace(key, ready) {
  const { user } = useAuth();
  useEffect(() => {
    if (!ready || !user?.uid) return;
    try { window.localStorage.setItem(lastKey(user.uid), key); } catch { /* sem armazenamento, volta aos pets */ }
  }, [key, ready, user?.uid]);
}
