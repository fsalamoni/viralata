/** Hooks de rotina, manutenção e estoque (flag SHELTER_OPERATIONS_V1). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import * as service from '../services/shelterOperationsService';

const key = (clubId, ...rest) => ['shelter-operations', clubId, ...rest];

const useList = (clubId, name, queryFn, enabled = true) => useQuery({
  queryKey: key(clubId, name), queryFn, enabled: !!clubId && enabled, staleTime: 15_000,
});

export const useRoutines = (clubId) => useList(clubId, 'routines', () => service.listRoutines(clubId));
export const useRoutineRuns = (clubId) => useList(clubId, 'runs', () => service.listRuns(clubId));
export const useOpenMaintenance = (clubId) => useList(clubId, 'maintenance', () => service.listOpenMaintenance(clubId));
export const useClosedMaintenance = (clubId, enabled) => useList(clubId, 'maintenance-closed', () => service.listClosedMaintenance(clubId), enabled);
export const useStock = (clubId) => useList(clubId, 'stock', () => service.listStock(clubId));
export const useMovements = (clubId, itemId) => useList(clubId, `movements-${itemId}`, () => service.listMovements(clubId, itemId), !!itemId);
export const useAssets = (clubId) => useList(clubId, 'assets', () => service.listAssets(clubId));

/** Uma mutação por ação; `names` diz quais listas reler, para não reler tudo a cada item marcado. */
function useAction(clubId, names, run) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars) => run(vars, user),
    onSettled: () => Promise.all(names.map((name) => qc.invalidateQueries({ queryKey: key(clubId, name) }))),
  });
}

export const useSaveRoutine = (clubId) => useAction(clubId, ['routines'], (v, u) => service.saveRoutine(clubId, v.current, v.input, u));
export const useDeleteRoutine = (clubId) => useAction(clubId, ['routines'], (routine, u) => service.deleteRoutine(clubId, routine, u));
export const useMarkItem = (clubId) => useAction(clubId, ['runs'], (v, u) => service.markRoutineItem(clubId, v.routine, v.itemId, v, u));
export const useSaveMaintenance = (clubId) => useAction(clubId, ['maintenance'], (v, u) => service.saveMaintenance(clubId, v.current, v.input, u));
export const useMaintenanceStatus = (clubId) => useAction(clubId, ['maintenance', 'maintenance-closed'], (v, u) => service.setMaintenanceStatus(clubId, v.order, v.status, u));
export const useSaveStockItem = (clubId) => useAction(clubId, ['stock'], (v, u) => service.saveStockItem(clubId, v.current, v.input, u));
export const useDeleteStockItem = (clubId) => useAction(clubId, ['stock'], (item, u) => service.deleteStockItem(clubId, item, u));
export const useRegisterMovement = (clubId, itemId) => useAction(clubId, ['stock', `movements-${itemId}`], (v, u) => service.registerMovement(clubId, v.item, v.input, u));
export const useSaveAsset = (clubId) => useAction(clubId, ['assets'], (v, u) => service.saveAsset(clubId, v.asset, v.input, u));
export const useLendAsset = (clubId) => useAction(clubId, ['assets'], (v, u) => service.lend(clubId, v.asset, v.input, u));
export const useReturnAsset = (clubId) => useAction(clubId, ['assets'], (v, u) => service.giveBack(clubId, v.asset, v.loanId, v.input, u));
export const useRetireAsset = (clubId) => useAction(clubId, ['assets'], (v, u) => service.setAssetRetired(clubId, v.asset, v.retired, u));
export const useDeleteAsset = (clubId) => useAction(clubId, ['assets'], (asset, u) => service.deleteAsset(clubId, asset, u));
