import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import {
  createCommunity,
  deleteCommunity,
  getCommunity,
  listCommunities,
  listMyCommunities,
  updateCommunity,
} from '@/modules/communities/services/communityService';

export function useCommunities() {
  return useQuery({ queryKey: ['communities'], queryFn: () => listCommunities() });
}

/**
 * Comunidades do usuário logado (dono + membro). Base para a detecção da
 * persona `community_staff` na V4.
 */
export function useMyCommunities(options = {}) {
  const { user } = useAuth();
  const { enabled = true } = options;
  return useQuery({
    queryKey: ['my-communities', user?.uid],
    queryFn: () => (user?.uid ? listMyCommunities(user.uid) : Promise.resolve([])),
    enabled: enabled && !!user?.uid,
  });
}

export function useAdminCommunities() {
  return useQuery({ queryKey: ['admin-communities'], queryFn: () => listCommunities({ includeHidden: true }) });
}

export function useCommunity(id) {
  return useQuery({ queryKey: ['community', id], queryFn: () => getCommunity(id), enabled: !!id });
}

export function useCreateCommunity() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: (data) => createCommunity(data, user),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['communities'] });
      qc.invalidateQueries({ queryKey: ['admin-communities'] });
      qc.invalidateQueries({ queryKey: ['admin-clubs'] });
    },
  });
}

export function useUpdateCommunity(id) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: (data) => updateCommunity(id, data, user),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['community', id] });
      qc.invalidateQueries({ queryKey: ['communities'] });
      qc.invalidateQueries({ queryKey: ['admin-communities'] });
      qc.invalidateQueries({ queryKey: ['admin-clubs'] });
      qc.invalidateQueries({ queryKey: ['clubs'] });
      qc.invalidateQueries({ queryKey: ['my-clubs'] });
    },
  });
}

export function useDeleteCommunity() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: (id) => deleteCommunity(id, user),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['communities'] });
      qc.invalidateQueries({ queryKey: ['admin-communities'] });
      qc.invalidateQueries({ queryKey: ['admin-clubs'] });
      qc.invalidateQueries({ queryKey: ['clubs'] });
      qc.invalidateQueries({ queryKey: ['my-clubs'] });
    },
  });
}

import {
  getCommunityMembership,
  listCommunityMembers,
  setCommunityMemberRole,
  setCommunityMemberPermissions,
  removeCommunityMember,
  joinCommunity,
  listMyUpcomingCommunityEvents,
  listCommunityEvents,
  listUpcomingCommunityEvents,
  createCommunityEvent,
  updateCommunityEvent,
  deleteCommunityEvent,
  getCommunityEvent,
  getCommunityEventRsvps,
  setCommunityEventRsvp,
  removeCommunityEventRsvp,
} from '../services/communityService';

export function useMyCommunityMembership(communityId) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['communityMembership', communityId, user?.uid],
    queryFn: () => getCommunityMembership(communityId, user?.uid),
    enabled: !!communityId && !!user?.uid,
  });
}

export function useCommunityMembers(communityId) {
  return useQuery({
    queryKey: ['communityMembers', communityId],
    queryFn: () => listCommunityMembers(communityId),
    enabled: !!communityId,
  });
}

export function useJoinCommunity(communityId) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: () => joinCommunity(communityId, user.uid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['communityMembers', communityId] });
      queryClient.invalidateQueries({ queryKey: ['communityMembership', communityId] });
    },
  });
}

export function useSetCommunityMemberRole(communityId) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: ({ targetUserId, role }) => setCommunityMemberRole(communityId, targetUserId, role, user),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['communityMembers', communityId] });
    },
  });
}

export function useSetCommunityMemberPermissions(communityId) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: ({ targetUserId, permissions }) => setCommunityMemberPermissions(communityId, targetUserId, permissions, user),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['communityMembers', communityId] });
    },
  });
}

export function useRemoveCommunityMember(communityId) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: (targetUserId) => removeCommunityMember(communityId, targetUserId, user),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['communityMembers', communityId] });
      queryClient.invalidateQueries({ queryKey: ['communityMembership', communityId] });
    },
  });
}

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
