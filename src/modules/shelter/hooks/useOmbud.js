/** Hooks da ouvidoria do abrigo (flag SHELTER_OMBUD_V1). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import * as service from '../services/ombudService';

export const useOmbudReports = (clubId) => useQuery({
  queryKey: ['shelter-ombud', clubId], queryFn: () => service.listReports(clubId), enabled: !!clubId, staleTime: 15_000,
});

export const useSendOmbud = (clubId) => useMutation({ mutationFn: (input) => service.sendReport(clubId, input) });

export const useFindOmbud = (clubId) => useMutation({ mutationFn: (protocol) => service.getByProtocol(clubId, protocol) });

export function useAnswerOmbud(clubId) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reply }) => service.answerReport(clubId, id, reply, user),
    onSettled: () => qc.invalidateQueries({ queryKey: ['shelter-ombud', clubId] }),
  });
}
