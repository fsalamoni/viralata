import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { createAbuseReport, createContentReport, getMyReports } from '../services/reportService';

const key = (uid) => ['my-reports', uid];

/** Denúncias que a própria pessoa enviou, das mais novas para as mais antigas. */
export function useMyReports() {
  const { user } = useAuth();
  return useQuery({ queryKey: key(user?.uid), queryFn: () => getMyReports(user.uid), enabled: Boolean(user?.uid) });
}

function useSendReport(send) {
  const { user } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input) => send(input, user),
    onSuccess: () => client.invalidateQueries({ queryKey: key(user?.uid) }),
  });
}

export const useCreateAbuseReport = () => useSendReport(createAbuseReport);
export const useCreateContentReport = () => useSendReport(createContentReport);
