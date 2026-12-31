/** Hooks dos padrinhos do abrigo (flag SHELTER_GODPARENTS_V1). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import * as service from '../services/shelterGodparentsService';

const key = (clubId, ...rest) => ['shelter-godparents', clubId, ...rest];

export const useGodparentSettings = (clubId, enabled = true) => useQuery({
  queryKey: key(clubId, 'settings'), queryFn: () => service.getSettings(clubId), enabled: !!clubId && enabled, staleTime: 60_000,
});

export const useGodparents = (clubId) => useQuery({
  queryKey: key(clubId, 'list'), queryFn: () => service.listGodparents(clubId), enabled: !!clubId, staleTime: 15_000,
});

export function useMyGodparent(clubId, enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: key(clubId, 'mine', user?.uid),
    queryFn: () => service.getMyGodparent(clubId, user.uid),
    enabled: !!clubId && !!user?.uid && enabled,
    staleTime: 15_000,
  });
}

function useAction(clubId, run) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars) => run(vars, user),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: key(clubId) });
      // Confirmar um mês lança receita na prestação de contas.
      qc.invalidateQueries({ queryKey: ['shelter-ledger', clubId] });
    },
  });
}

export const useSaveGodparentSettings = (clubId) => useAction(clubId, (input, u) => service.saveSettings(clubId, input, u));
export const usePledge = (clubId) => useAction(clubId, (v, u) => service.pledge(clubId, v.mine, v.input, u));
export const useSaveGodparent = (clubId) => useAction(clubId, (v, u) => service.saveGodparent(clubId, v.person, v.input, u));
export const useGodparentActive = (clubId) => useAction(clubId, (v, u) => service.setGodparentActive(clubId, v.person, v.active, u));
export const useDeclarePayment = (clubId) => useAction(clubId, (v, u) => service.declarePayment(clubId, v.month, v.paid, u));
export const useConfirmPayment = (clubId) => useAction(clubId, (v, u) => service.confirmPayment(clubId, v.person, v.month, u));
export const useUndoConfirm = (clubId) => useAction(clubId, (v, u) => service.undoConfirm(clubId, v.person, v.month, u));
export const useRemindGodparents = (clubId, clubName) => useAction(clubId, (late, u) => service.remind(clubId, clubName, late, u));
