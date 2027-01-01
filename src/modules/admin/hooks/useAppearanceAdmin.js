/** Edição da aparência: o que muda vira prévia nesta aba até ser publicado. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { describeChanges, normalizeAppearance } from '@/core/domain/appearance';
import { setPreviewAppearance, setPublishedAppearance, useAppearance } from '@/core/lib/appearanceStore';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import {
  deleteAppearanceDraft, getAppearanceDraft, listAppearanceVersions, publishAppearance, saveAppearanceDraft,
} from '../services/appearanceService';

const DRAFT = ['appearance-draft'];
const VERSIONS = ['appearance-versions'];

export const useAppearanceDraft = () => useQuery({ queryKey: DRAFT, queryFn: getAppearanceDraft });
export const useAppearanceVersions = () => useQuery({ queryKey: VERSIONS, queryFn: listAppearanceVersions });

export function useAppearanceEditor() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { appearance, published, preview } = useAppearance();
  const changes = preview ? describeChanges(published, preview) : '';

  const show = (next) => {
    const clean = normalizeAppearance(next);
    setPreviewAppearance(describeChanges(published, clean) ? clean : null);
  };
  const refresh = () => [DRAFT, VERSIONS].forEach((queryKey) => qc.invalidateQueries({ queryKey }));

  const save = useMutation({ mutationFn: () => saveAppearanceDraft(appearance, user), onSuccess: refresh });
  const publish = useMutation({
    mutationFn: () => publishAppearance(appearance, user, published),
    onSuccess: (live) => { setPublishedAppearance(live); setPreviewAppearance(null); refresh(); },
  });
  const dropDraft = useMutation({ mutationFn: deleteAppearanceDraft, onSuccess: refresh });
  return { appearance, published, preview, changes, show, save, publish, dropDraft };
}
