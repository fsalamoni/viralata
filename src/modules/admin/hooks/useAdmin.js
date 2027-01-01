/** Consultas e ações das telas do administrador. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { listMyCommunities } from '@/modules/communities/services/communityService';
import { listMyClubs } from '@/modules/organizations/services/clubService';
import { deletePet } from '@/modules/pets/services/petService';
import { getAllReports, updateReportStatus } from '@/modules/reports/services/reportService';
import {
  banUser, getAdminOverview, listAdminClubs, listAllPets, listAllUsers, listRecentNotifications, unbanUser, updateAdminClub,
} from '../services/adminService';
import { demoteFromAdmin, promoteToAdmin } from '../services/adminUsersService';

export const useAdminOverview = () => useQuery({ queryKey: ['adminOverview'], queryFn: getAdminOverview });
export const useAdminUsers = () => useQuery({ queryKey: ['admin-users'], queryFn: listAllUsers });
export const useAdminPets = () => useQuery({ queryKey: ['admin-pets'], queryFn: listAllPets });
export const useAdminClubs = () => useQuery({ queryKey: ['admin-clubs'], queryFn: listAdminClubs });
export const useAdminReports = () => useQuery({ queryKey: ['admin-reports'], queryFn: getAllReports });
/** Abrigos e comunidades de outra pessoa, para a ficha dela. */
export const useUserClubs = (uid) => useQuery({ queryKey: ['my-clubs', uid], queryFn: () => listMyClubs(uid), enabled: !!uid });
export const useUserCommunities = (uid) => useQuery({ queryKey: ['my-communities', uid], queryFn: () => listMyCommunities(uid), enabled: !!uid });
export const useAdminNotifications = (max) => useQuery({
  queryKey: ['admin-notifications', max], queryFn: () => listRecentNotifications(max),
});

export function useAdminReportStatus() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => updateReportStatus(id, status, user),
    onSuccess: () => Promise.all(['admin-reports', 'adminOverview'].map((key) => qc.invalidateQueries({ queryKey: [key] }))),
  });
}

export function useAdminUpdateClub() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clubId, updates }) => updateAdminClub(clubId, updates, user),
    onSuccess: () => ['admin-clubs', 'clubs', 'my-clubs', 'adminOverview'].forEach((key) => qc.invalidateQueries({ queryKey: [key] })),
  });
}

/** Suspender, liberar e escolher administradores. */
export function useAdminUserAction() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ type, uid, email, reason, until }) => ({
      suspend: () => banUser({ uid, email }, reason, user, until),
      release: () => unbanUser({ uid, email }, user),
      promote: () => promoteToAdmin(uid, user),
      demote: () => demoteFromAdmin(uid, user),
    })[type](),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  });
}

export function useAdminDeletePet() {
  const { user, isPlatformAdmin } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (petId) => deletePet(petId, {
      uid: user.uid, email: user.email, displayName: user.displayName, isPlatformAdmin,
    }),
    onSuccess: () => Promise.all(['admin-pets', 'adminOverview'].map((key) => qc.invalidateQueries({ queryKey: [key] }))),
  });
}
