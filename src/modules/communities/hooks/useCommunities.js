import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMembershipWithEntry } from '@/core/hooks/useAdminEntry';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { communityAccess } from '@/modules/communities/domain/permissions';
import {
  createCommunity,
  createCommunityEvent,
  deleteCommunity,
  deleteCommunityEvent,
  getCommunity,
  getCommunityEvent,
  getCommunityEventRsvps,
  getCommunityMembership,
  joinCommunity,
  joinCommunityByCode,
  listCommunities,
  listCommunityEvents,
  listCommunityMembers,
  listMyCommunities,
  listMyUpcomingCommunityEvents,
  listUpcomingCommunityEvents,
  removeCommunityEventRsvp,
  removeCommunityMember,
  setCommunityEventRsvp,
  setCommunityMemberPermissions,
  setCommunityMemberRole,
  updateCommunity,
  updateCommunityEvent,
} from '@/modules/communities/services/communityService';

export function useCommunities() {
  return useQuery({ queryKey: ['communities'], queryFn: () => listCommunities() });
}

/**
 * Comunidades do usuário logado (dono + membro). Base para a detecção da
 * persona `community_staff` na V4.
 */
export function useMyCommunities(options = {}) {
  const { user, viewAs } = useAuth();
  const { enabled = true } = options;
  return useQuery({
    queryKey: ['my-communities', user?.uid],
    queryFn: () => (user?.uid ? listMyCommunities(user.uid) : Promise.resolve([])),
    enabled: enabled && !!user?.uid && viewAs !== 'adotante',
  });
}

export function useAdminCommunities() {
  return useQuery({ queryKey: ['admin-communities'], queryFn: () => listCommunities({ includeHidden: true }) });
}

export function useCommunity(id) {
  return useQuery({ queryKey: ['community', id], queryFn: () => getCommunity(id), enabled: !!id });
}

/**
 * Mutação que mexe na comunidade ou em quem participa dela. Atualiza tudo o que
 * mostra a comunidade, inclusive as listas de abrigos ligados e o menu de acessos.
 */
function useCommunityAction(mutationFn) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: (vars) => mutationFn(vars, user),
    onSuccess: () => {
      ['community', 'communities', 'my-communities', 'admin-communities', 'communityMembers', 'communityMembership', 'clubs', 'my-clubs', 'admin-clubs']
        .forEach((key) => qc.invalidateQueries({ queryKey: [key] }));
    },
  });
}

/** Devolve o id da comunidade criada. */
export const useCreateCommunity = () => useCommunityAction(createCommunity);
export const useUpdateCommunity = (id) => useCommunityAction((data, user) => updateCommunity(id, data, user));
export const useDeleteCommunity = () => useCommunityAction(deleteCommunity);

export function useMyCommunityMembership(communityId) {
  const { user, viewAs } = useAuth();
  return useMembershipWithEntry('community', communityId, useQuery({
    queryKey: ['communityMembership', communityId, user?.uid],
    queryFn: () => getCommunityMembership(communityId, user?.uid),
    enabled: !!communityId && !!user?.uid && viewAs !== 'adotante',
  }));
}

/** O que a pessoa pode fazer na comunidade (ver `communityAccess`). */
export function useCommunityAccess(community) {
  const { user } = useAuth();
  const { data: membership } = useMyCommunityMembership(community?.id);
  return communityAccess(community, membership, user?.uid);
}

export function useCommunityMembers(communityId) {
  return useQuery({
    queryKey: ['communityMembers', communityId],
    queryFn: () => listCommunityMembers(communityId),
    enabled: !!communityId,
  });
}

export const useJoinCommunity = (communityId) => useCommunityAction((_, user) => joinCommunity(communityId, user.uid));
/** Devolve a comunidade do código. */
export const useJoinCommunityByCode = () => useCommunityAction(joinCommunityByCode);
export const useSetCommunityMemberRole = (communityId) => useCommunityAction(
  ({ uid, role }, user) => setCommunityMemberRole(communityId, uid, role, user),
);
export const useSetCommunityMemberPermissions = (communityId) => useCommunityAction(
  ({ uid, permissions }, user) => setCommunityMemberPermissions(communityId, uid, permissions, user),
);
/** Remove alguém ou, com o próprio uid, sai da comunidade. */
export const useRemoveCommunityMember = (communityId) => useCommunityAction(
  (uid, user) => removeCommunityMember(communityId, uid, user),
);

// ─── Community Event ──────────────────────────────────────────────────────────

/** Agenda aberta: próximos eventos de todas as comunidades públicas. */
export function useUpcomingCommunityEvents() {
  return useQuery({ queryKey: ['community-events', 'upcoming'], queryFn: () => listUpcomingCommunityEvents(), staleTime: 5 * 60 * 1000 });
}

export function useCommunityEvents(communityId) {
  return useQuery({
    queryKey: ['community-events', communityId],
    queryFn: () => listCommunityEvents(communityId),
    enabled: Boolean(communityId),
  });
}

function useCommunityEventAction(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all(['community-events', 'communityEvent', 'myUpcomingCommunityEvents']
      .map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
}

/** `{ id?, title, description, location, starts_at }`: com id, altera; sem id, cria. Devolve o id. */
export function useSaveCommunityEvent(communityId) {
  const { user } = useAuth();
  return useCommunityEventAction(async ({ id, ...data }) => {
    if (!id) return createCommunityEvent(communityId, data, user);
    await updateCommunityEvent(id, data);
    return id;
  });
}

export function useDeleteCommunityEvent() {
  return useCommunityEventAction((id) => deleteCommunityEvent(id));
}

export function useCommunityEvent(communityId, eventId) {
  return useQuery({
    queryKey: ['communityEvent', communityId, eventId],
    queryFn: () => getCommunityEvent(communityId, eventId),
    enabled: !!communityId && !!eventId,
  });
}

export function useMyUpcomingCommunityEvents(userId) {
  return useQuery({
    queryKey: ['myUpcomingCommunityEvents', userId],
    queryFn: () => listMyUpcomingCommunityEvents(userId),
    enabled: Boolean(userId),
  });
}

export function useCommunityEventRsvps(eventId) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['communityEventRsvps', eventId],
    queryFn: () => getCommunityEventRsvps(eventId),
    enabled: !!eventId && !!user?.uid, // a lista de nomes só aparece para quem entrou
  });
}

export function useSetCommunityEventRsvp(eventId) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: (status) =>
      setCommunityEventRsvp(
        eventId,
        user.uid,
        user.displayName || 'Membro',
        user.photoURL || '',
        status,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['communityEventRsvps', eventId] });
    },
  });
}

export function useRemoveCommunityEventRsvp(eventId) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: () => removeCommunityEventRsvp(eventId, user.uid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['communityEventRsvps', eventId] });
    },
  });
}
