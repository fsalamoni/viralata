/** Dados de "Minhas adoções": pedidos a abrigos e a tutores, e os acompanhamentos que chegam. */
import { useQuery } from '@tanstack/react-query';
import { usePetsById } from '@/modules/pets/hooks/useFavorites';
import { useInterestsByUser } from '@/modules/pets/hooks/usePets';
import { followUpSteps } from '@/modules/shelter/domain/operational/postAdoption';
import { useMyApplications } from '@/modules/shelter/hooks/useAdoptionApplications';
import { getPostAdoption } from '@/modules/shelter/services/postAdoptionService';
import { mergeRequests, requestState } from '../domain/requests';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Etapas que já podem ser respondidas ou chegam em 30 dias, a mais antiga primeiro. */
async function getUpcomingFollowUps(adopted) {
  const posts = await Promise.all(adopted.map((a) => getPostAdoption(a.shelter_club_id, a.id)));
  const limit = Date.now() + 30 * DAY_MS;
  return posts
    .filter((p) => p?.status === 'active')
    .flatMap((p) => {
      const app = adopted.find((a) => a.id === p.id);
      return followUpSteps(p)
        .filter((s) => s.state !== 'done' && s.dueAt.getTime() <= limit)
        .map((s) => ({
          ...s,
          key: `${p.id}-${s.index}`,
          petName: p.pet_name || 'seu pet',
          to: `/adocoes/${app.shelter_club_id}/${p.id}`,
        }));
    })
    .sort((a, b) => a.dueAt - b.dueAt)
    .slice(0, 5);
}

export function useMyRequests(uid) {
  const applications = useMyApplications(uid);
  const interests = useInterestsByUser(uid);
  const merged = mergeRequests(applications.data, interests.data);
  const { petOf } = usePetsById(merged.map((r) => r.pet_id));
  return {
    requests: merged.map((request) => {
      const pet = petOf(request.pet_id);
      return { ...request, pet, state: requestState(request, pet) };
    }),
    queries: [applications, interests],
  };
}

export function useFollowUps(uid) {
  const { data: applications = [] } = useMyApplications(uid);
  const adopted = applications.filter((a) => a.status === 'adoption_completed');
  return useQuery({
    queryKey: ['post-adoption', 'mine', uid, adopted.map((a) => a.id).join()],
    queryFn: () => getUpcomingFollowUps(adopted),
    enabled: adopted.length > 0,
    staleTime: 30_000,
  });
}
