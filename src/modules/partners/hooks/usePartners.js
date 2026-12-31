import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import {
  countBanner, deleteBanner, deletePartner, listActiveBanners, listPartners, saveBanner, savePartner,
} from '../services/partnersService';

export const usePartners = () => useQuery({ queryKey: ['partners', 'all'], queryFn: listPartners });

export const useBannerCount = (banner) => useQuery({
  queryKey: ['partners', 'count', banner.id], queryFn: () => countBanner(banner.partnerId, banner.id),
});

const NONE = [];

export function useActiveBanners() {
  const enabled = useFeatureFlag(FEATURE_FLAG.PUBLIC_PARTNER_BANNERS_V1);
  const { data } = useQuery({ queryKey: ['partners', 'active'], queryFn: listActiveBanners, staleTime: 5 * 60_000, enabled });
  return (enabled && data) || NONE;
}

/** `type`: 'partner', 'banner', 'delete-partner' ou 'delete-banner'. */
export function usePartnerAction() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ type, partner, banner, input }) => ({
      partner: () => savePartner(partner?.id, input, user),
      banner: () => saveBanner(partner.id, banner?.id, input, user),
      'delete-partner': () => deletePartner(partner, user),
      'delete-banner': () => deleteBanner(banner, user),
    })[type](),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['partners'] }),
  });
}
