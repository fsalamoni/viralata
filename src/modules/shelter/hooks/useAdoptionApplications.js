/**
 * @fileoverview Hooks React Query para o Workflow de Adoção (Fase 3).
 *
 * @see docs/SHELTER_MGMT_ROADMAP.md § Fase 3
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  listApplications,
  listMyApplications,
  getApplication,
  submitAdoptionApplication,
  decideApplication,
  cancelApplication,
  completeAdoption,
  listAdoptionNotes,
  replyInterview,
  saveAdoptionNote,
  scheduleInterview,
} from '@/modules/shelter/services/adoptionService';
import {
  cancelReturnRequest,
  confirmReturn,
  getPostAdoption,
  listPostAdoptions,
  requestReturn,
  submitCheckIn,
} from '@/modules/shelter/services/postAdoptionService';

const STALE_TIME_MS = 30_000;

/**
 * Todas as applications do usuário logado, cross-abrigo (TASK-129 —
 * bloco "Minhas adoções" no perfil).
 */
export function useMyApplications(applicantUid) {
  return useQuery({
    queryKey: ['applications', 'mine', applicantUid],
    queryFn: () => listMyApplications(applicantUid),
    enabled: Boolean(applicantUid),
    staleTime: STALE_TIME_MS,
  });
}

export function useApplications(shelterClubId, options = {}) {
  // D-REACT-QUERY-KEY-PRIMITIVES (2026-07-30): queryKey com primitivos.
  const { status, maxResults, petId } = options;
  return useQuery({
    queryKey: ['applications', shelterClubId, status ?? null, maxResults ?? null, petId ?? null],
    queryFn: () => listApplications(shelterClubId, options),
    enabled: Boolean(shelterClubId),
    staleTime: STALE_TIME_MS,
  });
}

export function useApplication(shelterClubId, applicationId) {
  return useQuery({
    queryKey: ['application', shelterClubId, applicationId],
    queryFn: () => getApplication(shelterClubId, applicationId),
    enabled: Boolean(shelterClubId && applicationId),
    staleTime: STALE_TIME_MS,
  });
}

export function useSubmitApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ input, actor }) => submitAdoptionApplication(input, actor),
    onSuccess: (data, vars) => {
      if (vars.input?.shelter_club_id) {
        qc.invalidateQueries({ queryKey: ['applications', vars.input.shelter_club_id] });
      }
    },
  });
}

export function useDecideApplication(shelterClubId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ applicationId, decision, actor }) =>
      decideApplication(shelterClubId, applicationId, decision, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['applications', shelterClubId] });
      // A decisão muda a situação do pet.
      qc.invalidateQueries({ queryKey: ['pet'] });
      qc.invalidateQueries({ queryKey: ['pets'] });
    },
  });
}

export function useCancelApplication(shelterClubId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ applicationId, reason, actor }) =>
      cancelApplication(shelterClubId, applicationId, reason, actor),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['applications', shelterClubId] });
      qc.invalidateQueries({ queryKey: ['pet'] });
      qc.invalidateQueries({ queryKey: ['pets'] });
    },
  });
}

/** Mutação que atualiza o pedido, a lista do abrigo e o acompanhamento. */
function useAdoptionMutation(mutationFn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all(['application', 'applications', 'post-adoption', 'pet', 'pets', 'adopter-dashboard']
      .map((key) => qc.invalidateQueries({ queryKey: [key] }))),
  });
}

export const useScheduleInterview = (clubId) => useAdoptionMutation(
  ({ applicationId, input, actor }) => scheduleInterview(clubId, applicationId, input, actor),
);
export const useReplyInterview = (clubId, applicationId) => useAdoptionMutation(
  ({ reply, actor }) => replyInterview(clubId, applicationId, reply, actor),
);
export const useCompleteAdoption = (clubId) => useAdoptionMutation(
  ({ applicationId, input, actor }) => completeAdoption(clubId, applicationId, input, actor),
);

export function useAdoptionNotes(clubId) {
  return useQuery({
    queryKey: ['adoption-notes', clubId],
    queryFn: () => listAdoptionNotes(clubId),
    enabled: Boolean(clubId),
    staleTime: STALE_TIME_MS,
  });
}

export function useSaveAdoptionNote(clubId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ applicationId, text, actor }) => saveAdoptionNote(clubId, applicationId, text, actor),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['adoption-notes', clubId] }),
  });
}

/** Acompanhamentos do abrigo, por id do pedido. */
export function usePostAdoptions(clubId) {
  return useQuery({
    queryKey: ['post-adoption', clubId],
    queryFn: async () => Object.fromEntries((await listPostAdoptions(clubId)).map((p) => [p.id, p])),
    enabled: Boolean(clubId),
    staleTime: STALE_TIME_MS,
  });
}

export function usePostAdoption(clubId, applicationId, enabled = true) {
  return useQuery({
    queryKey: ['post-adoption', clubId, applicationId],
    queryFn: () => getPostAdoption(clubId, applicationId),
    enabled: Boolean(enabled && clubId && applicationId),
    staleTime: STALE_TIME_MS,
  });
}

export const useSubmitCheckIn = (clubId, applicationId) => useAdoptionMutation(
  ({ stepIndex, input, actor }) => submitCheckIn(clubId, applicationId, stepIndex, input, actor),
);
export const useRequestReturn = (clubId, applicationId) => useAdoptionMutation(
  ({ reason, actor }) => requestReturn(clubId, applicationId, reason, actor),
);
export const useCancelReturnRequest = (clubId, applicationId) => useAdoptionMutation(
  ({ actor }) => cancelReturnRequest(clubId, applicationId, actor),
);
export const useConfirmReturn = (clubId) => useAdoptionMutation(
  ({ applicationId, reason, actor }) => confirmReturn(clubId, applicationId, reason, actor),
);
