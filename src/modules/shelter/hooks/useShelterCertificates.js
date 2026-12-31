/** Hooks das certidões do abrigo (flag SHELTER_CERTIFICATES_V1). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import * as service from '../services/shelterCertificatesService';

const key = (clubId) => ['shelter-certificates', clubId];

export function useCertificates(clubId) {
  return useQuery({
    queryKey: key(clubId),
    queryFn: () => service.listCertificates(clubId),
    enabled: !!clubId,
    staleTime: 60_000,
  });
}

function useAction(clubId, run) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars) => run(vars, user),
    onSettled: () => qc.invalidateQueries({ queryKey: key(clubId) }),
  });
}

export const useSaveCertificate = (clubId) => useAction(clubId, (v, u) => service.saveCertificate(clubId, v.current, v.input, v.file, u));
export const useDeleteCertificate = (clubId) => useAction(clubId, (cert, u) => service.deleteCertificate(clubId, cert, u));
