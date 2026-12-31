/**
 * Regras de permissão do painel de administração de uma organização.
 *
 * Modelo:
 *  - Proprietário (`club.created_by === currentUserUid` ou membership.user_id):
 *    sempre todas as permissões, implícito, não pode ser editado/removido pela UI.
 *  - Administrador (`membership.role === 'admin'`) sem `permissions`
 *    explícito: tratado como tendo todas (compatibilidade com admins
 *    promovidos antes desta granularidade existir).
 *  - Administrador com `permissions` explícito, ou membro comum com
 *    `permissions`: só as chaves marcadas `true`. `animals` também aceita o
 *    campo legado `permissions.edit_pets` (era a única permissão granular
 *    antes deste modelo).
 *
 * Aceita `currentUserUid` como parâmetro de fallback em organizações
 * LEGADAS cujo criador não foi inserido em `organization_members`.
 * (Espelha o comportamento do módulo de comunidades.)
 *
 * Cuidar da equipe (aprovar pedidos, convidar, dizer o que cada um pode fazer)
 * é só do proprietário e dos administradores: é o que as rules aceitam.
 */

import { CLUB_PERMISSION_KEYS, CLUB_ROLE } from './constants.js';

/**
 * Verifica se um dado usuário (via membership OU via currentUserUid) é o
 * dono da ONG.
 *
 * Assinatura: (club, membership, currentUserUid?)
 *  - Se `currentUserUid` for passado, vale tanto se houver doc de membership
 *    (member.user_id === club.created_by) quanto se o caller passar o uid
 *    direto (útil quando a membership ainda não carregou / não existe).
 *  - Compatível com chamadas antigas de 2 args (member only).
 */
export function isClubOwner(club, membership, currentUserUid) {
  if (!!club?.created_by && !!currentUserUid && club.created_by === currentUserUid) return true;
  return !!club?.created_by && !!membership?.user_id && club.created_by === membership.user_id;
}

export function hasClubPermission(club, membership, key, currentUserUid) {
  if (isClubOwner(club, membership, currentUserUid)) return true;
  if (!membership) return false;

  const perms = membership.permissions;
  if (membership.role === CLUB_ROLE.ADMIN && !perms) return true;

  if (!perms) return false;
  if (key === 'animals' && perms.edit_pets === true) return true;
  return perms[key] === true;
}

/** true se o usuário deve ver o painel de administração (alguma aba disponível). */
export function hasAnyClubPermission(club, membership, currentUserUid) {
  if (isClubOwner(club, membership, currentUserUid)) return true;
  if (!membership) return false;
  if (membership.role === CLUB_ROLE.ADMIN) return true;
  return CLUB_PERMISSION_KEYS.some((key) => hasClubPermission(club, membership, key, currentUserUid));
}

/** Mapa com o valor efetivo de cada permissão. */
export function effectiveClubPermissions(club, membership, currentUserUid) {
  const result = {};
  CLUB_PERMISSION_KEYS.forEach((key) => {
    result[key] = hasClubPermission(club, membership, key, currentUserUid);
  });
  return result;
}


/** O usuário pode criar/editar/excluir QUALQUER post do mural? */
export function canManageClubFeed(club, membership, currentUserUid) {
  return hasClubPermission(club, membership, 'feed', currentUserUid);
}

/** O usuário pode excluir um post específico (autor OU permissão de feed)? */
export function canDeleteClubPost(post, club, membership, currentUserUid) {
  if (!post) return false;
  if (post.author_id && post.author_id === currentUserUid) return true;
  return canManageClubFeed(club, membership, currentUserUid);
}

/** O usuário pode CURTIR este post? (precisa estar logado e o post permite) */
export function canLikeClubPost(post, user) {
  if (!user?.uid) return false;
  if (!post) return false;
  if (post.allow_likes === true) return true;
  if (post.allow_interaction === 'likes' || post.allow_interaction === 'both') return true;
  return false;
}

/** O usuário pode COMENTAR neste post? */
export function canCommentOnClubPost(post, user) {
  if (!user?.uid) return false;
  if (!post) return false;
  if (post.allow_comments === true) return true;
  if (post.allow_interaction === 'comments' || post.allow_interaction === 'both') return true;
  return false;
}


/** Quem pode criar/editar/excluir os chamados de doação. */
export function canManageClubDonations(club, membership, currentUserUid) {
  return hasClubPermission(club, membership, 'donations', currentUserUid);
}

/** Quem pode ver e atualizar o status dos comprovantes enviados pelo público. */
export function canManageClubReceipts(club, membership, currentUserUid) {
  return canManageClubDonations(club, membership, currentUserUid);
}


export function canManageClubFinance(club, membership, currentUserUid) {
  return hasClubPermission(club, membership, 'finance', currentUserUid);
}


/** Só proprietário e administradores mexem na equipe (as rules recusam os demais). */
export function canManageClubTeam(club, membership, currentUserUid) {
  if (isClubOwner(club, membership, currentUserUid)) return true;
  return membership?.role === CLUB_ROLE.ADMIN && hasClubPermission(club, membership, 'team', currentUserUid);
}

export function canManageVolunteers(club, membership, currentUserUid) {
  return hasClubPermission(club, membership, 'volunteers', currentUserUid);
}

/** Quem cuida da equipe muda qualquer pessoa, menos o proprietário. */
export function canEditMember(club, member, membership, currentUserUid) {
  if (isClubOwner(club, member)) return false; // owner é imutável
  if (isClubOwner(club, membership, currentUserUid)) return true;
  return canManageClubTeam(club, membership, currentUserUid);
}


/** Quem pode responder no chat dedicado com a ONG.
 *  Por padrão: o owner e qualquer admin com permissão FEED ou TEAM.
 *  Ajuste no painel se a ONG quiser restringir. */
export function canReplyInClubChat(club, membership, currentUserUid) {
  if (isClubOwner(club, membership, currentUserUid)) return true;
  return hasClubPermission(club, membership, 'feed', currentUserUid)
    || hasClubPermission(club, membership, 'team', currentUserUid);
}
