import { COMMUNITY_PERMISSION, COMMUNITY_ROLE } from './constants.js';

/**
 * O que a pessoa pode fazer na comunidade. As regras do banco repetem esta conta
 * (`canManageCommunity` e `communityCan` em firestore.rules).
 *
 * @param {object|null} community
 * @param {object|null} membership documento de `community_members`. Dono de
 *   comunidade antiga pode não ter o seu: vale o `owner_id`.
 * @param {string|null|undefined} uid
 */
export function communityAccess(community, membership, uid) {
  const isOwner = Boolean(uid && community?.owner_id === uid);
  const isAdmin = isOwner || membership?.role === COMMUNITY_ROLE.ADMIN;
  const can = (key) => isAdmin || membership?.permissions?.[key] === true;
  return {
    isOwner,
    isAdmin,
    isMember: isOwner || Boolean(membership && !membership.via_entry),
    // Com acesso da administração dá para cuidar, não para falar pela comunidade.
    canPost: !membership?.via_entry && can(COMMUNITY_PERMISSION.FEED),
    canEvents: can(COMMUNITY_PERMISSION.EVENTS),
  };
}

/**
 * Quem cuida e quem participa, separados. Dono de comunidade antiga pode não ter
 * documento de participante: entra assim mesmo, e sempre em primeiro.
 */
export function communityPeople(community, members = []) {
  const owner = community?.owner_id;
  const all = !owner || members.some((m) => m.user_id === owner) ? members : [{ user_id: owner, role: COMMUNITY_ROLE.ADMIN }, ...members];
  const isTeam = (m) => m.user_id === owner || m.role === COMMUNITY_ROLE.ADMIN;
  return {
    team: all.filter(isTeam).sort((a, b) => (b.user_id === owner) - (a.user_id === owner)),
    participants: all.filter((m) => !isTeam(m)),
  };
}
