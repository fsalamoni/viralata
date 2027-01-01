/**
 * Os lugares da plataforma e o menu de cada um (flag `places_v1`).
 *
 * Uma conta só, com funções que se somam. A pessoa está na área dela ou na
 * gestão de um abrigo, de uma comunidade ou da plataforma. Quem diz onde ela
 * está é o endereço da página: não existe "acesso ativo" guardado para
 * divergir da tela, nem troca sem aviso.
 *
 * Isto é navegação. Quem autoriza são as regras do banco.
 */
import {
  AlertTriangle, Building2, Calendar, CalendarDays, ClipboardList, HandCoins, HandHeart, Home, ListTodo, LogIn, MessageCircle,
  MessageSquare, PawPrint, Settings, Shield, ShoppingBag, Ticket, User, Users, Wallet,
} from 'lucide-react';
import { PERSONA_TYPE, parsePersonaKey } from '@/core/domain/personas';
import { hasAnyClubPermission, hasClubPermission } from '@/modules/organizations/domain/permissions';

export const PLACE = Object.freeze({ PERSONAL: 'personal', SHELTER: 'shelter', COMMUNITY: 'community', ADMIN: 'admin' });

export const PLACE_ICON = Object.freeze({
  [PLACE.PERSONAL]: User, [PLACE.SHELTER]: Building2, [PLACE.COMMUNITY]: Users, [PLACE.ADMIN]: Shield,
});

const PERSONAL = Object.freeze({
  key: PLACE.PERSONAL, type: PLACE.PERSONAL, id: null, name: 'Minha área', role: 'Adoções, conversas e seus dados', to: '/perfil',
});

const ADMIN = Object.freeze({
  key: PLACE.ADMIN, type: PLACE.ADMIN, id: null, name: 'Administração', role: 'Gestão da plataforma', to: '/admin',
});

/**
 * Onde a pessoa pode estar. Só entra na lista o que ela de fato administra ou
 * onde tem tarefa: participar de uma comunidade não é um lugar de gestão.
 *
 * @param {{ uid?: string, clubs?: Array, communities?: Array, isPlatformAdmin?: boolean, manageArea?: boolean }} who
 *   `clubs` e `communities` como vêm de `listMyClubs` e `listMyCommunities`.
 *   `manageArea`: a comunidade tem tela de gestão própria (flag `manage_area_v1`).
 */
export function buildPlaces({ uid, clubs = [], communities = [], isPlatformAdmin = false, manageArea = false } = {}) {
  const shelters = clubs.map((club) => {
    const membership = { user_id: uid, role: club.my_role, permissions: club.my_permissions };
    return hasAnyClubPermission(club, membership, uid) && {
      key: `${PLACE.SHELTER}:${club.id}`,
      type: PLACE.SHELTER,
      id: club.id,
      name: club.name || 'Abrigo',
      role: club.my_role === 'admin' ? 'Abrigo, administração' : 'Abrigo, equipe',
      to: `/organizacoes/${club.id}/admin`,
      can: (permission) => hasClubPermission(club, membership, permission, uid),
    };
  }).filter(Boolean);
  const groups = communities.filter((c) => c.my_role === 'admin').map((c) => ({
    key: `${PLACE.COMMUNITY}:${c.id}`,
    type: PLACE.COMMUNITY,
    id: c.id,
    name: c.name || 'Comunidade',
    role: 'Comunidade, administração',
    to: `/comunidade/${c.id}${manageArea ? '/gestao' : ''}`,
  }));
  const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR');
  return [PERSONAL, ...shelters.sort(byName), ...groups.sort(byName), ...(isPlatformAdmin ? [ADMIN] : [])];
}

/** O lugar da página aberta. O que não é gestão de um lugar da pessoa é a área dela. */
export function placeOf(places, pathname = '') {
  const [, area, id, sub] = pathname.split('/');
  let key = PLACE.PERSONAL;
  if (area === 'admin') key = PLACE.ADMIN;
  else if (area === 'organizacoes' && (sub === 'admin' || sub === 'eventos')) key = `${PLACE.SHELTER}:${id}`;
  else if (area === 'comunidade' && id) key = `${PLACE.COMMUNITY}:${id}`;
  const place = places.find((p) => p.key === key);
  // Gestão de um lugar que não é da pessoa só abre para a administração, com justificativa.
  if (!place && (sub === 'admin' || sub === 'gestao')) key = PLACE.ADMIN;
  // Com gestão própria, a página da comunidade é pública como a do abrigo.
  if (place?.type === PLACE.COMMUNITY && place.to.endsWith('/gestao') && sub !== 'gestao') key = PLACE.PERSONAL;
  return places.find((p) => p.key === key) || places[0] || PERSONAL;
}

const PERSONA_PLACE = {
  [PERSONA_TYPE.SHELTER_STAFF]: PLACE.SHELTER, [PERSONA_TYPE.COMMUNITY_STAFF]: PLACE.COMMUNITY, [PERSONA_TYPE.PLATFORM_ADMIN]: PLACE.ADMIN,
};

/**
 * Para onde `/` leva quem já entrou: o último lugar de gestão aberto neste
 * aparelho ou, no primeiro uso, o acesso que a conta tinha antes dos lugares.
 * Se a pessoa saiu daquele abrigo, vai para os pets. Quem não adota vai ao
 * primeiro lugar que cuida ou à área dela.
 */
export function placeHome(places, lastKey, savedPersona, { adopts = true } = {}) {
  const { type, scopeId } = parsePersonaKey(savedPersona);
  const key = lastKey || [PERSONA_PLACE[type], scopeId].filter(Boolean).join(':');
  const place = places.find((p) => p.key === key);
  if (place && place.type !== PLACE.PERSONAL) return place.to;
  if (adopts) return '/feed';
  return (places.find((p) => !place && p.type !== PLACE.PERSONAL) || PERSONAL).to;
}

const PETS = { label: 'Pets', icon: PawPrint, to: '/feed' };
const SHELTERS = { label: 'Abrigos', icon: Building2, to: '/organizacoes' };
const COMMUNITIES = { label: 'Comunidades', icon: Users, to: '/comunidade' };
const EVENTS = { label: 'Eventos', icon: Calendar, to: '/eventos' };
const CHAT = { label: 'Conversas', icon: MessageCircle, to: '/chat' };
const MINE = { label: 'Minha área', icon: User, to: '/perfil' };
const MARKET = { label: 'Mercado', icon: ShoppingBag, to: '/mercado' };

/** Barra de baixo no celular: no máximo cinco itens, os mesmos nomes do resto da tela. */
export function placeBar(place, { signedIn = true, adopts = true } = {}) {
  const { type, id } = place;
  if (!signedIn) return [PETS, SHELTERS, COMMUNITIES, EVENTS, { label: 'Entrar', icon: LogIn, to: '/login' }];
  if (type === PLACE.SHELTER) {
    const panel = `/organizacoes/${id}/admin`;
    // Quem cuida de tudo vê os três primeiros; quem cuida só do dinheiro vê o dinheiro.
    const work = [
      { label: 'Animais', icon: PawPrint, to: `${panel}?tab=animals`, needs: 'animals' },
      { label: 'Pedidos', icon: ClipboardList, to: `${panel}?tab=applications`, needs: 'animals' },
      { label: 'Mural', icon: MessageSquare, to: `${panel}?tab=feed`, needs: 'feed' },
      { label: 'Doações', icon: HandCoins, to: `${panel}?tab=donations`, needs: 'donations' },
      { label: 'Contas', icon: Wallet, to: `${panel}?tab=finance`, needs: 'finance' },
      { label: 'Voluntários', icon: HandHeart, to: `${panel}?tab=volunteers`, needs: 'volunteers' },
    ].filter((item) => place.can(item.needs)).slice(0, 3);
    return [
      { label: 'Início', icon: Home, to: panel },
      ...work,
      { label: 'Tarefas', icon: ListTodo, to: `${panel}?tab=tasks` },
    ];
  }
  if (type === PLACE.COMMUNITY) {
    if (place.to.endsWith('/gestao')) {
      return [
        { label: 'Pessoas', icon: Users, to: place.to },
        { label: 'Eventos', icon: CalendarDays, to: `${place.to}?tab=eventos` },
        { label: 'Convites', icon: Ticket, to: `${place.to}?tab=convites` },
        { label: 'Dados', icon: Settings, to: `${place.to}?tab=dados` },
      ];
    }
    const page = `/comunidade/${id}`;
    return [
      { label: 'Mural', icon: MessageSquare, to: page },
      { label: 'Conversas', icon: MessageCircle, to: `${page}?tab=forum` },
      { label: 'Eventos', icon: CalendarDays, to: `${page}?tab=eventos` },
      { label: 'Pessoas', icon: Users, to: `${page}?tab=pessoas` },
      { label: 'Ajustes', icon: Settings, to: `${page}?tab=config` },
    ];
  }
  if (type === PLACE.ADMIN) {
    return [
      { label: 'Início', icon: Shield, to: '/admin' },
      { label: 'Pessoas', icon: User, to: '/admin/usuarios' },
      { label: 'Abrigos', icon: Building2, to: '/admin/organizacoes' },
      { label: 'Comunidades', icon: Users, to: '/admin/comunidades' },
      { label: 'Denúncias', icon: AlertTriangle, to: '/admin/denuncias' },
    ];
  }
  return adopts ? [PETS, SHELTERS, COMMUNITIES, CHAT, MINE] : [SHELTERS, COMMUNITIES, EVENTS, CHAT, MINE];
}

/**
 * Menu do topo no computador. No abrigo e na comunidade fica vazio: as abas da
 * própria página, logo abaixo, já são esse menu. Com o seletor à vista,
 * "Minha área" já está nele.
 */
export function placeTop(place, { signedIn = true, market = false, switcher = false, adopts = true } = {}) {
  if (signedIn && (place.type === PLACE.SHELTER || place.type === PLACE.COMMUNITY)) return [];
  if (signedIn && place.type === PLACE.ADMIN) return placeBar(place);
  return [...(adopts ? [PETS] : []), SHELTERS, COMMUNITIES, EVENTS, ...(market ? [MARKET] : []), ...(signedIn ? [CHAT] : []), ...(signedIn && !switcher ? [MINE] : [])];
}
