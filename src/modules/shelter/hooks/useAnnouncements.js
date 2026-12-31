/** Hooks dos comunicados do abrigo (flag SHELTER_ANNOUNCEMENTS_V1). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import * as service from '../services/announcementService';

export const useAnnouncements = (clubId) => useQuery({
  queryKey: ['shelter-announcements', clubId], queryFn: () => service.listAnnouncements(clubId), enabled: !!clubId,
});

export const useAudiencePeople = (clubId) => useQuery({
  queryKey: ['shelter-audience', clubId], queryFn: () => service.listAudiencePeople(clubId), enabled: !!clubId, staleTime: 60_000,
});

export function useSendAnnouncement(clubId, clubName) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input) => service.sendAnnouncement(clubId, clubName, input, user),
    onSettled: () => qc.invalidateQueries({ queryKey: ['shelter-announcements', clubId] }),
  });
}
