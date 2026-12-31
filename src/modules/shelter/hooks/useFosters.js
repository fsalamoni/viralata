import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useClubMembers } from '@/modules/organizations/hooks/useClubs';
import { listFosterPeople } from '@/modules/shelter/domain/operational/fosterRosterView';
import { useShelterVolunteers } from '@/modules/shelter/hooks/useVolunteerProfile';
import {
  listFosterPlacements,
  listMyFosterPlacements,
  proposeFosterPlacement,
  acceptFosterPlacement,
  extendFosterPlacement,
  endFosterPlacement,
  cancelFosterPlacement,
  updateFosterAvailability,
} from '@/modules/shelter/services/fosterService';

const STALE_TIME_MS = 30_000;

/** Acolhimentos do abrigo. */
export function useFosters(shelterClubId) {
  return useQuery({
    queryKey: ['fosters', shelterClubId],
    queryFn: () => listFosterPlacements(shelterClubId),
    enabled: Boolean(shelterClubId),
    staleTime: STALE_TIME_MS,
  });
}

/** Pessoas que o abrigo pode chamar para acolher um pet. */
export function useFosterPeople(shelterClubId) {
  const { data: placements } = useFosters(shelterClubId);
  const { data: volunteers } = useShelterVolunteers(shelterClubId);
  const { data: members } = useClubMembers(shelterClubId);
  const people = useMemo(
    () => listFosterPeople({ placements, volunteers, members }),
    [placements, volunteers, members],
  );
  return { people };
}

/** Acolhimentos da pessoa, em todos os abrigos. */
export function useMyFosters(uid) {
  return useQuery({
    queryKey: ['my-fosters', uid],
    queryFn: () => listMyFosterPlacements(uid),
    enabled: Boolean(uid),
    staleTime: STALE_TIME_MS,
  });
}

function useFosterMutation(mutationFn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fosters'] });
      qc.invalidateQueries({ queryKey: ['my-fosters'] });
    },
  });
}

export const useProposeFoster = () => useFosterMutation(
  ({ input, actor }) => proposeFosterPlacement(input, actor),
);

export const useAcceptFoster = () => useFosterMutation(
  ({ shelterClubId, fosterId, acceptance, actor }) => acceptFosterPlacement(shelterClubId, fosterId, acceptance, actor),
);

export const useExtendFoster = (shelterClubId) => useFosterMutation(
  ({ fosterId, extension, actor }) => extendFosterPlacement(shelterClubId, fosterId, extension, actor),
);

export const useEndFoster = (shelterClubId) => useFosterMutation(
  ({ fosterId, endData, actor }) => endFosterPlacement(shelterClubId, fosterId, endData, actor),
);

export const useCancelFoster = () => useFosterMutation(
  ({ shelterClubId, fosterId, reason, actor }) => cancelFosterPlacement(shelterClubId, fosterId, reason, actor),
);

/** Fase 3 (SHELTER_FOSTER_V2): disponibilidade declarada do lar. */
export const useUpdateFosterAvailability = (shelterClubId) => useFosterMutation(
  ({ fosterId, input, actor }) => updateFosterAvailability(shelterClubId, fosterId, input, actor),
);
