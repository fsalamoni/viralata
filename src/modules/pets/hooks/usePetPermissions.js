import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { getMembership } from '@/modules/organizations/services/clubService';
import { getClub } from '@/modules/organizations/services/clubService';
import {
  hasClubPermission,
  isClubOwner,
} from '@/modules/organizations/domain/permissions';
import { CLUB_PERMISSION } from '@/modules/organizations/domain/constants';

/**
 * Decide se o usuário pode editar/deletar um pet, espelhando as regras do
 * Firestore (defense-in-depth: regras + service + UI).
 *
 * Cenários de permissão:
 * 1. Pet é pessoal (owner_type !== 'organization') E user.uid === pet.owner_id
 * 2. Pet é da ONG (owner_type === 'organization') E user é membro da ONG com
 *    permissão granular `animals` (= edit_pets na permissions map) ou é admin
 * 3. User é platform_admin (override do owner do projeto)
 *
 * Centraliza a lógica pra evitar divergência entre regras do Firestore,
 * service layer e UI.
 *
 * @param {object|null} pet
 * @returns {{ canEdit: boolean, canDelete: boolean, reason: string|null, isLoading?: boolean }}
 *   `reason` descreve POR QUE o usuário não pode editar (string PT-BR ou null
 *   quando pode). Útil pra UX explicar o bloqueio. `isLoading`: ainda não dá
 *   para dizer que não pode; quem redireciona precisa esperar.
 */
export function usePetPermissions(pet) {
  const { user, isPlatformAdmin } = useAuth();
  const ownerIsOrg = Boolean(pet?.owner_type === 'organization' && pet?.owner_id);
  const isOrgPet = ownerIsOrg;
  const targetClubId = isOrgPet ? pet.owner_id : null;

  // Membership na ONG dona do pet (apenas quando relevante)
  const { data: myMembership, isLoading: loadingMembership } = useQuery({
    queryKey: ['pet-perm', 'membership', targetClubId, user?.uid],
    queryFn: () => getMembership(targetClubId, user.uid),
    enabled: Boolean(isOrgPet && user?.uid && targetClubId),
    staleTime: 1000 * 60 * 2,
  });

  // Documento do clube (necessário para checar se user é owner do clube)
  const { data: club, isLoading: loadingClub } = useQuery({
    queryKey: ['pet-perm', 'club', targetClubId],
    queryFn: () => getClub(targetClubId),
    enabled: Boolean(isOrgPet && targetClubId),
    staleTime: 1000 * 60 * 5,
  });

  const decision = canCurrentUserEditPet({
    pet,
    user,
    userProfile: isPlatformAdmin ? { role: 'platform_admin' } : null,
    orgMembership: myMembership,
    orgClub: club,
  });
  if (decision.canEdit || !isOrgPet || !user) return decision;
  return { ...decision, isLoading: loadingMembership || loadingClub };
}

/**
 * A decisão em si, sem React Query: recebe o pet, o abrigo e o vínculo já
 * carregados. É o que `usePetPermissions` usa.
 *
 * @param {object|null} pet
 * @param {object|null} user  objeto FirebaseUser (precisa de .uid) — null = anônimo
 * @param {object|null} userProfile  profile do usuário (precisa de .role)
 * @param {object|null} orgMembership  { role, permissions } ou null
 * @param {object|null} orgClub  clube do pet (precisa de .created_by) — apenas pra org pet
 * @returns {{ canEdit: boolean, canDelete: boolean, reason: string|null }}
 */
export function canCurrentUserEditPet({ pet, user, userProfile, orgMembership, orgClub }) {
  if (!pet || !user) {
    return { canEdit: false, canDelete: false, reason: 'Faça login para gerenciar pets.' };
  }
  const isPlatformAdmin = userProfile?.role === 'platform_admin';
  if (isPlatformAdmin) {
    return { canEdit: true, canDelete: true, reason: null };
  }
  const isOrgPet = pet.owner_type === 'organization';

  // DEFENSE-IN-DEPTH: se é pet de ONG, os dados do clube/membership DEVEM
  // ser consistentes com o pet. Se orgClub.id !== pet.owner_id, os dados
  // estão errados (chamador passou clube errado) — bloqueia por segurança.
  if (isOrgPet && orgClub && orgClub.id && pet.owner_id && orgClub.id !== pet.owner_id) {
    return {
      canEdit: false,
      canDelete: false,
      reason: 'Dados inconsistentes: clube não corresponde ao pet.',
    };
  }
  if (isOrgPet && orgMembership && orgMembership.user_id && orgMembership.user_id !== user.uid) {
    return {
      canEdit: false,
      canDelete: false,
      reason: 'Dados inconsistentes: membership não pertence ao usuário.',
    };
  }

  if (!isOrgPet) {
    if (user.uid === pet.owner_id) {
      return { canEdit: true, canDelete: true, reason: null };
    }
    return {
      canEdit: false,
      canDelete: false,
      reason: 'Você não é o responsável por este pet.',
    };
  }
  if (orgMembership && orgClub) {
    const hasPermission =
      isClubOwner(orgClub, orgMembership, user?.uid) ||
      hasClubPermission(orgClub, orgMembership, CLUB_PERMISSION.ANIMALS, user?.uid);
    if (hasPermission) {
      return { canEdit: true, canDelete: true, reason: null };
    }
    return {
      canEdit: false,
      canDelete: false,
      reason: 'Você faz parte do abrigo, mas não tem permissão para gerenciar os animais dele.',
    };
  }

  // Edge case: pet de ONG, sem membership carregada ainda, mas o user é o
  // criador da ONG. Permite também (espelha o hook React).
  if (isOrgPet && orgClub?.created_by && user?.uid && orgClub.created_by === user.uid) {
    return { canEdit: true, canDelete: true, reason: null };
  }

  return {
    canEdit: false,
    canDelete: false,
    reason: 'Apenas membros do abrigo responsável podem gerenciar este pet.',
  };
}
