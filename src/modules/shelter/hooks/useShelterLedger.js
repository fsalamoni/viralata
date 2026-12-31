/**
 * useShelterLedger.js — TASK-791
 *
 * Hooks React Query para prestação de contas do abrigo.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import {
  listShelterLedgerEntries,
  createShelterLedgerEntry,
  deleteShelterLedgerEntry,
  listShelterLedgerCategories,
  createShelterLedgerCategory,
  updateShelterLedgerCategory,
  deleteShelterLedgerCategory,
} from '../services/shelterLedgerService';

export function useShelterLedger(clubId) {
  return useQuery({
    queryKey: ['shelter-ledger', clubId],
    queryFn: () => listShelterLedgerEntries(clubId),
    enabled: !!clubId,
  });
}

export function useCreateShelterLedgerEntry(clubId) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data) => createShelterLedgerEntry(clubId, data, user),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shelter-ledger', clubId] }),
  });
}

export function useDeleteShelterLedgerEntry(clubId) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entryId) => deleteShelterLedgerEntry(clubId, entryId, user),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shelter-ledger', clubId] }),
  });
}

export function useShelterLedgerCategories(clubId) {
  return useQuery({
    queryKey: ['shelter-ledger-categories', clubId],
    queryFn: () => listShelterLedgerCategories(clubId),
    enabled: !!clubId,
  });
}

export function useCreateShelterLedgerCategory(clubId) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data) => createShelterLedgerCategory(clubId, data, user),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shelter-ledger-categories', clubId] }),
  });
}

export function useUpdateShelterLedgerCategory(clubId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ categoryId, updates }) =>
      updateShelterLedgerCategory(clubId, categoryId, updates),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shelter-ledger-categories'] }),
  });
}

export function useDeleteShelterLedgerCategory(clubId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (categoryId) => deleteShelterLedgerCategory(clubId, categoryId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['shelter-ledger-categories'] }),
  });
}
