import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { checkInOut, checkInVisit, deleteParticipation } from '@/modules/shelter/services/volunteerParticipationService';
import {
  joinShift, listMyParticipations, listUpcomingShifts, shiftParticipationId,
} from '@/modules/shelter/services/volunteerShiftService';

const STALE_TIME_MS = 30_000;

export function useUpcomingShifts(clubIds) {
  const key = [...clubIds].sort().join(',');
  return useQuery({
    queryKey: ['volunteer-shifts', key],
    queryFn: () => listUpcomingShifts(clubIds),
    enabled: Boolean(key),
    staleTime: STALE_TIME_MS,
  });
}

/** Participações da pessoa em todos os abrigos, da mais recente para a mais antiga. */
export function useMyParticipations(uid) {
  return useQuery({
    queryKey: ['my-participations', uid],
    queryFn: () => listMyParticipations(uid),
    enabled: Boolean(uid),
    staleTime: STALE_TIME_MS,
  });
}

function useVolunteerMutation(mutationFn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all(
      ['volunteer-shifts', 'my-participations', 'volunteer-participations', 'exhibition-shifts']
        .map((key) => qc.invalidateQueries({ queryKey: [key] })),
    ),
  });
}

export const useJoinShift = () => useVolunteerMutation(({ shift, actor }) => joinShift(shift, actor));
export const useLeaveShift = () => useVolunteerMutation(({ shift, actor }) => deleteParticipation(
  shift.shelter_club_id, shiftParticipationId(shift.id, actor.uid), actor,
));
export const useMyCheckInOut = () => useVolunteerMutation(
  ({ participation, action, at, actor }) => checkInOut(
    participation.shelter_club_id, participation.id, { action, at }, actor,
  ),
);
export const useCheckInVisit = () => useVolunteerMutation(({ clubId, actor }) => checkInVisit(clubId, actor));
