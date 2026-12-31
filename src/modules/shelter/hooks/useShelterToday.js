/** Junta as listas que as abas do painel já usam (mesmo cache) e diz o que falta resolver hoje. */
import { useMemo } from 'react';
import { useJoinRequests } from '@/modules/organizations/hooks/useClubs';
import { useClubChatThreads } from '@/modules/organizations/hooks/useClubChat';
import { useAllClubReceipts } from '@/modules/organizations/hooks/useClubDonations';
import { todayItems } from '@/modules/shelter/domain/operational/today';
import { useApplications, usePostAdoptions } from './useAdoptionApplications';
import { useFosters } from './useFosters';
import { useShelterActiveMedications } from './useShelterPetRecords';
import { useGodparents } from './useShelterGodparents';
import { useAssets, useRoutineRuns, useRoutines, useStock } from './useShelterOperations';
import { useOmbudReports } from './useOmbud';
import { useCertificates } from './useShelterCertificates';
import { useSponsors } from './useShelterSponsors';
import { useStoreOrders } from './useShelterStore';
import { useShelterTasks } from './useShelterTasks';

/** `has(aba)`: se a pessoa vê aquela aba do painel. Lista fora do alcance dela nem é pedida. */
export function useShelterToday(clubId, has, pets) {
  const when = (tab) => (has(tab) ? clubId : null);
  // Pedidos para entrar: as regras do banco só mostram à administração, como a aba `general`.
  const queries = {
    applications: useApplications(when('applications')),
    postAdoptions: usePostAdoptions(when('applications')),
    medications: useShelterActiveMedications(when('health')),
    tasks: useShelterTasks(when('tasks')),
    routines: useRoutines(when('operations')),
    routineRuns: useRoutineRuns(when('operations')),
    stock: useStock(when('operations')),
    assets: useAssets(when('operations')),
    joinRequests: useJoinRequests(when('general')),
    fosters: useFosters(when('foster')),
    chats: useClubChatThreads(when('chat')),
    ombud: useOmbudReports(when('ombud')),
    receipts: useAllClubReceipts(when('donations')),
    godparents: useGodparents(when('godparents')),
    orders: useStoreOrders(when('store')),
    certificates: useCertificates(when('certificates')),
    sponsors: useSponsors(when('sponsors')),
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
