import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { getFavoriteIds, getPetById, setFavorite } from '../services/petService';

/** Favoritos de quem está logado. Uma leitura só, compartilhada por todos os corações da tela. */
export function useFavoriteIds() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['favorites', user?.uid],
    queryFn: () => getFavoriteIds(user.uid),
    enabled: Boolean(user?.uid),
    staleTime: Infinity, // só muda por useToggleFavorite, que atualiza o cache
  });
}

export function useToggleFavorite() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const key = ['favorites', user?.uid];
  return useMutation({
    mutationFn: ({ petId, favorite }) => setFavorite(user.uid, petId, favorite),
    onMutate: async ({ petId, favorite }) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData(key);
      qc.setQueryData(key, (ids = []) => [...ids.filter((id) => id !== petId), ...(favorite ? [petId] : [])]);
      return { previous };
    },
    onError: (_err, _vars, ctx) => qc.setQueryData(key, ctx?.previous),
  });
}

/** Os pets de uma lista de ids, cada um lido uma vez. `petOf`: undefined enquanto carrega, null se saiu do ar. */
export function usePetsById(ids) {
  const unique = [...new Set(ids)];
  const results = useQueries({
    queries: unique.map((id) => ({
      queryKey: ['pets', id], queryFn: () => getPetById(id), staleTime: 1000 * 60 * 5,
    })),
  });
  const pets = new Map(unique.map((id, i) => [id, results[i].data]));
  return { petOf: (id) => pets.get(id), isLoading: results.some((r) => r.isLoading) };
}

/** Os pets favoritos em si, do mais recente ao mais antigo. Quem saiu do ar é omitido. */
export function useFavoritePets() {
  const { data: ids = [], isLoading } = useFavoriteIds();
  const { petOf, isLoading: petsLoading } = usePetsById(ids);
  return { pets: [...ids].reverse().map(petOf).filter(Boolean), isLoading: isLoading || petsLoading };
}
