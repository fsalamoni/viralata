/** Hooks do selo de abrigo verificado (flag SHELTER_VERIFIED_V1). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import { isVerified } from '../domain/verification';
import * as service from '../services/verificationService';

export const useVerificationEnabled = () => useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_VERIFIED_V1);

/** Uma consulta só, compartilhada por todos os cartões do diretório. */
export function useIsVerified(club) {
  const enabled = useVerificationEnabled();
  const { data } = useQuery({
    queryKey: ['club-verifications'], queryFn: service.listVerifications, enabled, staleTime: 5 * 60_000,
  });
  return enabled && isVerified(club, data?.[club?.id]);
}

export const useVerificationRequest = (clubId) => useQuery({
  queryKey: ['club-verification-request', clubId], queryFn: () => service.getRequest(clubId), enabled: !!clubId,
});

export const usePendingVerifications = () => useQuery({
  queryKey: ['club-verification-pending'], queryFn: service.listPendingRequests,
});

export function useRequestVerification(club) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => service.requestVerification(club, input, user),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['club-verification-request', club.id] }),
  });
}

export function useDecideVerification() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clubId, reason, request }) => service.decideVerification(clubId, reason, user, request),
    onSettled: () => Promise.all(['club-verifications', 'club-verification-pending', 'club-verification-request']
      .map((key) => qc.invalidateQueries({ queryKey: [key] }))),
  });
}
