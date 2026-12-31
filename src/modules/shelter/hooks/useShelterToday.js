/** Junta as listas que as abas do painel já usam (mesmo cache) e diz o que falta resolver hoje. */
import { useMemo } from 'react';
import { useJoinRequests } from '@/modules/organizations/hooks/useClubs';
import { useClubChatThreads } from '@/modules/organizations/hooks/useClubChat';
import { useAllClubReceipts } from '@/modules/organizations/hooks/useClubDonations';
import { todayItems } from '@/modules/shelter/domain/operational/today';
import { useApplications, usePostAdoptions } from './useAdoptionApplications';
import { useFosters } from './useFosters';
import { useAllShelterDonationReceipts } from './useShelterDonations';
import { useShelterActiveMedications } from './useMedications';
import { useGodparents } from './useShelterGodparents';
import { useAssets, useRoutineRuns, useRoutines, useStock } from './useShelterOperations';
import { useOmbudReports } from './useOmbud';
import { useStoreOrders } from './useShelterStore';
import { useShelterTasks } from './useShelterTasks';

/** `can`: o que a pessoa pode ver e o que está ligado. Lista fora do alcance dela nem é pedida. */
export function useShelterToday(clubId, can, pets) {
  const when = (allowed) => (allowed ? clubId : null);
  const queries = {
    applications: useApplications(when(can.applications)),
    postAdoptions: usePostAdoptions(when(can.applications)),
    medications: useShelterActiveMedications(when(can.medications)),
    tasks: useShelterTasks(when(can.tasks)),
    routines: useRoutines(when(can.operations)),
    routineRuns: useRoutineRuns(when(can.operations)),
    stock: useStock(when(can.operations)),
    assets: useAssets(when(can.operations)),
    joinRequests: useJoinRequests(when(can.admin)),
    fosters: useFosters(when(can.fosters)),
    chats: useClubChatThreads(when(can.chats)),
    ombud: useOmbudReports(when(can.ombud)),
    receipts: useAllClubReceipts(when(can.receipts)),
    campaignReceipts: useAllShelterDonationReceipts(when(can.campaignReceipts)),
    godparents: useGodparents(when(can.godparents)),
    orders: useStoreOrders(when(can.orders)),
  };
  const all = Object.values(queries);
  const stamp = all.map((q) => q.dataUpdatedAt).join();
  const items = useMemo(
    () => {
      const data = Object.fromEntries(Object.entries(queries).map(([key, q]) => [key, q.data]));
      // Vem como { [id do pedido]: acompanhamento }.
      return todayItems({ ...data, postAdoptions: Object.values(data.postAdoptions || {}), pets });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `stamp` muda quando qualquer lista muda.
    [stamp, pets],
  );
  return {
    items,
    isLoading: all.some((q) => q.isLoading),
    isError: all.some((q) => q.isError),
    refetch: () => all.filter((q) => q.isError).forEach((q) => q.refetch()),
  };
}
