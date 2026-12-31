/** Feiras de adoção do abrigo: consultas e ações. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as service from '@/modules/shelter/services/exhibitionService';

const STALE_TIME_MS = 30_000;
const KEYS = ['exhibitions', 'exhibition', 'exhibition-shifts', 'exhibition-post-event-logs', 'volunteer-participations'];

export function useExhibitions(clubId, { maxResults = 200 } = {}) {
  return useQuery({
    queryKey: ['exhibitions', clubId, maxResults],
    queryFn: () => service.listExhibitions(clubId, { maxResults }),
    enabled: Boolean(clubId),
    staleTime: STALE_TIME_MS,
  });
}

export function useExhibition(clubId, exhibitionId) {
  return useQuery({
    queryKey: ['exhibition', clubId, exhibitionId],
    queryFn: () => service.getExhibition(clubId, exhibitionId),
    enabled: Boolean(clubId && exhibitionId),
    staleTime: STALE_TIME_MS,
  });
}

export function useShifts(clubId, exhibitionId) {
  return useQuery({
    queryKey: ['exhibition-shifts', clubId, exhibitionId],
    queryFn: () => service.listShifts(clubId, exhibitionId),
    enabled: Boolean(clubId && exhibitionId),
    staleTime: STALE_TIME_MS,
  });
}

export function usePostEventLogs(clubId, exhibitionId, enabled = true) {
  return useQuery({
    queryKey: ['exhibition-post-event-logs', clubId, exhibitionId],
    queryFn: () => service.listPostEventLogs(clubId, exhibitionId),
    enabled: Boolean(clubId && exhibitionId && enabled),
    staleTime: STALE_TIME_MS,
  });
}

/** `useExhibitionAction('createShift', clubId, actor).mutateAsync([exhibitionId, input])` */
export function useExhibitionAction(name, clubId, actor) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args) => service[name](clubId, ...args, actor),
    onSuccess: () => Promise.all([
      ...KEYS.map((key) => qc.invalidateQueries({ queryKey: [key, clubId] })),
      name === 'closeExhibition' && qc.invalidateQueries({ queryKey: ['pets'] }),
    ]),
  });
}
