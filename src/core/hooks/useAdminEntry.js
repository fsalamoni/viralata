/** Acesso aberto da administração, com justificativa. Ver `core/services/adminEntryService.js`. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { closeEntry, listEntryLogs, listOpenEntries, openEntry } from '@/core/services/adminEntryService';

/** Só para a administração, com a flag ligada. Para os outros não consulta nada. */
export function useAdminEntryEnabled() {
  const { isPlatformAdmin } = useAuth();
  const on = useFeatureFlag(FEATURE_FLAG.ADMIN_ENTRY_V1);
  return Boolean(isPlatformAdmin && on);
}

export function useAdminEntries() {
  const { user } = useAuth();
  const enabled = useAdminEntryEnabled();
  const query = useQuery({
    queryKey: ['admin-entries', user?.uid],
    queryFn: () => listOpenEntries(user.uid),
    enabled: enabled && Boolean(user?.uid),
    // Com acesso aberto, confere a cada minuto: é o que atualiza a contagem e fecha a tela quando vence.
    refetchInterval: ({ state }) => (state.data?.length ? 60_000 : false),
  });
  return { entries: (enabled && query.data) || [], isLoading: query.isLoading };
}

export function useAdminEntry(kind, id) {
  const { entries, isLoading } = useAdminEntries();
  return { entry: entries.find((e) => e.target_kind === kind && e.target_id === id) || null, isLoading };
}

/**
 * Consulta de participação que vale como administração enquanto o acesso está
 * aberto. `via_entry` distingue de quem é mesmo da equipe.
 */
export function useMembershipWithEntry(kind, id, query) {
  const { user } = useAuth();
  const { entry, isLoading } = useAdminEntry(kind, id);
  if (isLoading) return { ...query, isLoading: true };
  if (!entry || query.data?.role === 'admin') return query;
  return { ...query, data: { user_id: user.uid, role: 'admin', via_entry: true } };
}

export function useOpenEntry() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data) => openEntry(data, user),
    // O que a tela não podia ler agora pode.
    onSuccess: () => qc.invalidateQueries(),
  });
}

export function useCloseEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: closeEntry,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin-entries'] });
      // O que foi lido com o acesso não fica guardado depois dele.
      qc.removeQueries({ type: 'inactive' });
      qc.invalidateQueries();
    },
  });
}

export const useEntryLogs = () => useQuery({
  queryKey: ['admin-entry-logs'], queryFn: () => listEntryLogs(), enabled: useAdminEntryEnabled(),
});
