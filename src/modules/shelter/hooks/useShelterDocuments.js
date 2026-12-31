/** Hooks dos documentos do abrigo (flag SHELTER_DOCUMENTS_V1). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { SHELTER_FEATURE_FLAG } from '../domain/constants';
import * as service from '../services/shelterDocumentsService';

const KEY = 'shelter-documents';

export const useDocuments = (clubId) => useQuery({
  queryKey: [KEY, clubId, 'all'], queryFn: () => service.listDocuments(clubId), enabled: !!clubId,
});

/** Os publicados, para quem visita a página ou pede adoção. */
export function usePublishedDocuments(clubId) {
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_DOCUMENTS_V1);
  const { data = [] } = useQuery({
    queryKey: [KEY, clubId, 'published'],
    queryFn: () => service.listPublishedDocuments(clubId),
    enabled: enabled && !!clubId,
    staleTime: 5 * 60_000,
  });
  return enabled ? data : [];
}

export const useDocument = (clubId, docId) => useQuery({
  queryKey: [KEY, clubId, 'one', docId], queryFn: () => service.getDocument(clubId, docId), enabled: !!clubId && !!docId,
});

function useAction(clubId, run) {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars) => run(vars, user),
    onSettled: () => qc.invalidateQueries({ queryKey: [KEY, clubId] }),
  });
}

export const useSaveDocument = (clubId) => useAction(clubId, (v, u) => service.saveDocument(clubId, v.current, v.input, u));
export const useDeleteDocument = (clubId) => useAction(clubId, (d, u) => service.deleteDocument(clubId, d, u));
