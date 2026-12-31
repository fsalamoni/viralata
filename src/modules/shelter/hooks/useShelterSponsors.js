/** Hooks dos parceiros do abrigo (flag SHELTER_SPONSORS_V1). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import * as service from '../services/shelterSponsorsService';

export const useSponsors = (clubId) => useQuery({
  queryKey: ['shelter-sponsors', clubId], queryFn: () => service.listSponsors(clubId), enabled: !!clubId, staleTime: 60_000,
});

export const usePublicSponsors = (clubId) => useQuery({
  queryKey: ['shelter-public-sponsors', clubId], queryFn: () => service.listPublicSponsors(clubId), enabled: !!clubId, staleTime: 5 * 60_000,
});

function useAction(clubId, run) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars) => run(vars, user),
    onSettled: () => Promise.all(['shelter-sponsors', 'shelter-public-sponsors']
      .map((key) => qc.invalidateQueries({ queryKey: [key, clubId] }))),
  });
}

export const useSaveSponsor = (clubId) => useAction(clubId, (v, u) => service.saveSponsor(clubId, v.current, v.input, u));
export const useEndSponsor = (clubId) => useAction(clubId, (s, u) => service.endSponsor(clubId, s, u));
export const useRenewSponsor = (clubId) => useAction(clubId, (s, u) => service.renewSponsor(clubId, s, u));
