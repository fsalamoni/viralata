/** O que se pode liberar para um membro da equipe, na ordem em que aparece na tela. */
import { CLUB_PERMISSION, CLUB_ROLE } from './constants.js';
import { isClubOwner } from './permissions.js';

export const MEMBER_PERMISSIONS = Object.freeze([
  { key: CLUB_PERMISSION.ANIMALS, label: 'Animais', description: 'Pets, saúde, pedidos de adoção, lares, vitrines, estoque e loja.' },
  { key: CLUB_PERMISSION.VOLUNTEERS, label: 'Voluntários', description: 'Lista de voluntários e presença.' },
  { key: CLUB_PERMISSION.FEED, label: 'Mural e conversas', description: 'Publicar no mural e responder quem escreve para o abrigo.' },
  { key: CLUB_PERMISSION.DONATIONS, label: 'Doações', description: 'Campanhas de doação e comprovantes recebidos.' },
  { key: CLUB_PERMISSION.FINANCE, label: 'Contas', description: 'Prestação de contas, padrinhos, parceiros e certidões.' },
]);

/** Uma linha dizendo até onde vai o acesso da pessoa. */
export function accessSummary({ owner, admin, permissions } = {}) {
  if (owner) return 'Responsável pelo abrigo, pode tudo';
  const granted = MEMBER_PERMISSIONS.filter(({ key }) => permissions?.[key]);
  if (admin && granted.length === MEMBER_PERMISSIONS.length) return 'Administra o abrigo, pode tudo';
  if (granted.length === 0) return 'Sem acesso ao painel';
  return `Cuida de: ${granted.map(({ label }) => label.toLowerCase()).join(', ')}`;
}

/** Responsável, administradores e membros, cada grupo por nome. */
export function sortTeam(club, members) {
  const rank = (m) => (isClubOwner(club, m) ? 0 : m.role === CLUB_ROLE.ADMIN ? 1 : 2);
  return [...members].sort((a, b) => rank(a) - rank(b) || String(a.user_name || '').localeCompare(String(b.user_name || ''), 'pt-BR'));
}
