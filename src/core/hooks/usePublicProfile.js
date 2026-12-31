import { useQuery } from '@tanstack/react-query';
import { getPublicProfile } from '@/core/services/publicProfileService';

/** Nome, foto e cidade de alguém. Só responde para quem entrou na conta (rules). */
export function usePublicProfile(uid) {
  return useQuery({
    queryKey: ['public-profiles', uid],
    queryFn: () => getPublicProfile(uid),
    enabled: Boolean(uid),
    staleTime: 1000 * 60 * 5,
  });
}
