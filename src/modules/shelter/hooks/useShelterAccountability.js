/** Hooks da prestação de contas completa (flag SHELTER_ACCOUNTABILITY_V1). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import * as service from '../services/shelterAccountabilityService';

const key = (clubId, ...rest) => ['shelter-accountability', clubId, ...rest];

export function useReceipts(clubId, enabled) {
  return useQuery({
    queryKey: key(clubId, 'receipts'),
    queryFn: () => service.listReceipts(clubId),
    enabled: !!clubId && enabled,
  });
}

export function useBudget(clubId, year, enabled) {
  return useQuery({
    queryKey: key(clubId, 'budget', String(year)),
    queryFn: () => service.getBudget(clubId, year),
    enabled: !!clubId && enabled,
  });
}

export function useFinanceReports(clubId, enabled) {
  return useQuery({
    queryKey: key(clubId, 'reports'),
    queryFn: () => service.listReports(clubId),
    enabled: !!clubId && enabled,
  });
}

export function useOldLedger(clubId) {
  return useQuery({
    queryKey: key(clubId, 'old-ledger'),
    queryFn: () => service.listOldLedger(clubId),
    enabled: !!clubId,
    staleTime: Infinity,
  });
}

/** Uma mutação por ação; todas atualizam o livro e a prestação de contas. */
function useAction(clubId, run) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars) => run(vars, user),
    // onSettled: importação que falha no meio já gravou lotes.
    onSettled: () => Promise.all([
      qc.invalidateQueries({ queryKey: key(clubId) }),
      qc.invalidateQueries({ queryKey: ['shelter-ledger', clubId] }),
    ]),
  });
}

export const useAttachReceipt = (clubId) => useAction(clubId, ({ entryId, file }, user) => service.attachReceipt(clubId, entryId, file, user));
export const useReverseEntry = (clubId) => useAction(clubId, ({ entry, date, reason }, user) => service.reverseEntry(clubId, entry, { date, reason }, user));
export const useImportMovements = (clubId) => useAction(clubId, (movements, user) => service.importMovements(clubId, movements, user));
export const useSaveBudget = (clubId) => useAction(clubId, ({ year, budget }, user) => service.saveBudget(clubId, year, budget, user));
export const useCloseYear = (clubId) => useAction(clubId, ({ year, notes }, user) => service.closeYear(clubId, year, { notes }, user));
export const useReopenYear = (clubId) => useAction(clubId, (year, user) => service.reopenYear(clubId, year, user));
export const useGiveOpinion = (clubId) => useAction(clubId, ({ year, opinion, text }, user) => service.giveOpinion(clubId, year, { opinion, text }, user));
