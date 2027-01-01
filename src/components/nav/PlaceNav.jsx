/** Os menus do lugar onde a pessoa está (flag `places_v1`): topo, menu do celular e barra de baixo. */
import { HandHeart, LifeBuoy, Search } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { NavList, NavRow } from '@/components/nav/PersonaTopbar';
import { TabBar } from '@/components/PersonaBottomTabBar';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { PLACE, placeBar, placeHome, placeTop } from '@/core/domain/places';
import { readLastPlace, usePlaces, useRememberPlace } from '@/core/hooks/usePlaces';
import { useAdoption } from '@/core/hooks/useAdoption';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';

function useTopItems() {
  const { places, current, signedIn, isLoading } = usePlaces();
  const { adopts } = useAdoption();
  const market = useFeatureFlag(FEATURE_FLAG.PLATFORM_MARKETPLACE_V1);
  return { current, signedIn, items: isLoading ? [] : placeTop(current, { signedIn, market, adopts, switcher: places.length > 1 }) };
}

export function PlaceTopNav() {
  return <NavRow items={useTopItems().items} />;
}

/** O que não cabe na barra de baixo. */
export function PlaceMobileNav({ onNavigate }) {
  const { current, signedIn, items } = useTopItems();
  const help = useFeatureFlag(FEATURE_FLAG.HELP_CENTER_V1);
  const personal = current.type === PLACE.PERSONAL;
  return (
    <NavList
      onNavigate={onNavigate}
      items={[
        ...(items.length ? items : placeBar(current, { signedIn })),
        ...(personal ? [{ label: 'Buscar', to: '/busca', icon: Search }, { label: 'Ser voluntário', to: '/voluntarios', icon: HandHeart }] : []),
        ...(help ? [{ label: 'Ajuda', to: '/ajuda', icon: LifeBuoy }] : []),
      ]}
    />
  );
}

export function PlaceBottomBar() {
  const { current, signedIn, isLoading } = usePlaces();
  const { adopts } = useAdoption();
  useRememberPlace(current.key, signedIn && !isLoading);
  if (isLoading) return null;
  return <TabBar items={placeBar(current, { signedIn, adopts })} place={current.type} />;
}

/** `/` para quem já entrou. */
export function GoToMyPlace({ fallback }) {
  const { user, userProfile } = useAuth();
  const { places, isLoading } = usePlaces();
  const { adopts } = useAdoption();
  if (isLoading || !userProfile) return fallback;
  return <Navigate to={placeHome(places, readLastPlace(user.uid), userProfile.active_persona, { adopts })} replace />;
}
