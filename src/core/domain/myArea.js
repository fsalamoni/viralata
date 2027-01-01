/** Minha área: o papel da pessoa em cada abrigo e comunidade, em uma linha, e o que isso permite. */
import { COMMUNITY_PERMISSION_LABELS } from '@/modules/communities/domain/constants';
import { communityAccess } from '@/modules/communities/domain/permissions';
import { MEMBER_PERMISSIONS, accessSummary } from '@/modules/organizations/domain/memberPermissions';
import { effectiveClubPermissions, hasAnyClubPermission, isClubOwner } from '@/modules/organizations/domain/permissions';

/** @param {object} club como vem de `listMyClubs` (`my_role`, `my_permissions`) */
export function shelterRole(club, uid) {
  const membership = { user_id: uid, role: club.my_role, permissions: club.my_permissions };
  const permissions = effectiveClubPermissions(club, membership, uid);
  const manages = hasAnyClubPermission(club, membership, uid);
  return {
    id: club.id,
    name: club.name || 'Abrigo',
    manages,
    summary: manages
      ? accessSummary({ owner: isClubOwner(club, membership, uid), admin: club.my_role === 'admin', permissions })
      : 'Você está na equipe, sem acesso ao painel. As tarefas que derem a você aparecem aqui.',
    can: manages ? MEMBER_PERMISSIONS.filter(({ key }) => permissions[key]) : [],
  };
}

/** @param {object} community como vem de `listMyCommunities` (`my_role`, `my_permissions`) */
export function communityRole(community, uid) {
  const access = communityAccess(community, { role: community.my_role, permissions: community.my_permissions }, uid);
  const tasks = Object.entries(COMMUNITY_PERMISSION_LABELS).filter(([key]) => community.my_permissions?.[key]).map(([, label]) => label.toLowerCase());
  let summary = 'Você participa';
  if (access.isOwner) summary = 'Você criou e administra';
  else if (access.isAdmin) summary = 'Você administra';
  else if (tasks.length) summary = `Você participa e pode ${tasks.join(' e ')}`;
  return { id: community.id, name: community.name || 'Comunidade', manages: access.isAdmin, summary };
}

/** Quem cuida vem antes de quem só participa; depois, por nome. */
export const byRole = (a, b) => (b.manages - a.manages) || a.name.localeCompare(b.name, 'pt-BR');
