/** Feiras de adoção abertas ao público (agenda, página inicial e página da feira). */
import { useQuery } from '@tanstack/react-query';
import { getPublicExhibition, listUpcomingPublicExhibitions } from '../services/exhibitionPublicService';

const STALE = 5 * 60 * 1000;

export function useUpcomingPublicExhibitions() {
  return useQuery({ queryKey: ['exhibitions-public', 'upcoming'], queryFn: () => listUpcomingPublicExhibitions(), staleTime: STALE });
}

export function usePublicExhibition(id) {
  return useQuery({
    queryKey: ['exhibitions-public', id],
    queryFn: () => getPublicExhibition(id),
    enabled: Boolean(id),
    staleTime: STALE,
  });
}
