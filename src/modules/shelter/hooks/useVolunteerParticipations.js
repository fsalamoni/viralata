/**
 * @fileoverview Hooks React Query para Volunteer Participations (Fase 13).
 *
 * Coleção: clubs/{clubId}/volunteer_participations/{participationId}.
 * Cobre: list, create, check-in/out, delete.
 *
 * @see docs/SHELTER_MGMT_ROADMAP.md § Fase 13
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  listParticipations,
  createParticipation,
  checkInOut,
  deleteParticipation,
} from '@/modules/shelter/services/volunteerParticipationService';

const STALE_TIME_MS = 30_000;

export function useParticipations(shelterClubId, options = {}) {
  // D-REACT-QUERY-KEY-PRIMITIVES (2026-07-30): queryKey com primitivos.
  const { volunteerUid, eventType, exhibitionId, maxResults } = options;
  return useQuery({
    queryKey: ['volunteer-participations', shelterClubId, volunteerUid ?? null, eventType ?? null, exhibitionId ?? null, maxResults ?? null],
    queryFn: () => listParticipations(shelterClubId, options),
    enabled: Boolean(shelterClubId),
    staleTime: STALE_TIME_MS,
  });
}

export function useCreateParticipation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ input, actor }) => createParticipation(input, actor),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['volunteer-participations', data.shelter_club_id] });
    },
  });
}

export function useCheckInOut(shelterClubId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ participationId, input, actor }) =>
      checkInOut(shelterClubId, participationId, input, actor),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['volunteer-participations', shelterClubId] }),
  });
}

export function useDeleteParticipation(shelterClubId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ participationId, actor }) =>
      deleteParticipation(shelterClubId, participationId, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['volunteer-participations', shelterClubId] });
      qc.invalidateQueries({ queryKey: ['exhibition-shifts', shelterClubId] });
    },
  });
}
