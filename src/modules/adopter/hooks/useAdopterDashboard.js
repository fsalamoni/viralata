/**
 * Dados do "Meu painel" de quem adota: pedidos, próximos acompanhamentos,
 * favoritos e quanto do perfil está preenchido.
 */
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFavoritePets } from '@/modules/pets/hooks/useFavorites';
import { followUpSteps } from '@/modules/shelter/domain/operational/postAdoption';
import { useAdopterProfile } from '@/modules/shelter/hooks/useAdopterProfile';
import { useMyApplications } from '@/modules/shelter/hooks/useAdoptionApplications';
import { getPostAdoption } from '@/modules/shelter/services/postAdoptionService';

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

export function useAdopterDashboard() {
  const uid = useAuth().user?.uid;
  const { data: profile, isLoading: profileLoading } = useAdopterProfile(uid);
  const { data: applications = [], isLoading: applicationsLoading } = useMyApplications(uid);
  const { pets: favorites, isLoading: favoritesLoading } = useFavoritePets();

  const count = (...statuses) => applications.filter((a) => statuses.includes(a.status)).length;
  const adopted = applications.filter((a) => a.status === 'adoption_completed');
  const { data: followUps = [], isLoading: followUpsLoading } = useQuery({
    queryKey: ['post-adoption', 'mine', uid, adopted.map((a) => a.id).join()],
    queryFn: () => getUpcomingFollowUps(adopted),
    enabled: adopted.length > 0,
    staleTime: 30_000,
  });

  return {
    isLoading: profileLoading || applicationsLoading,
    profileCompleteness: profile?.profile_completeness ?? 0,
    adoptions: {
      total: applications.length,
      concluded: adopted.length,
      approved: count('approved'),
      waiting: count('applied', 'under_review'),
    },
    followUps,
    followUpsLoading,
    favorites,
    favoritesLoading,
  };
}
