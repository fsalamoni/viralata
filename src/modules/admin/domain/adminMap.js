/**
 * O painel da administração por assunto (flag `admin_hub_v1`): seções, busca,
 * fila do que espera decisão e grupos dos recursos.
 */
import {
  AlertTriangle, BarChart3, Bell, Building2, Database, KeyRound, Megaphone, MessageSquareText, Palette, PawPrint, ScrollText, SlidersHorizontal, ToggleRight, UserCog, Users, UsersRound,
} from 'lucide-react';
import { FEATURE_FLAG, FEATURE_FLAG_META } from '@/core/featureFlags';
import { parseTimestamp } from '@/core/utils/timestamp';
import { reportTitle } from '@/modules/reports/domain/report';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';

/** `words`: outros nomes pelos quais alguém procura a tela. `flag`: só aparece com o recurso ligado; `not`, com ele desligado. */
export const ADMIN_SECTIONS = Object.freeze([
  ['Pessoas e lugares', 'Quem usa a plataforma. Abra a ficha para ver tudo o que está ligado a cada um.', [
    { to: '/admin/usuarios', icon: Users, label: 'Pessoas', hint: 'Contas, suspensões e quem administra', count: 'users', words: 'usuários contas banir suspender administradores' },
    { to: '/admin/organizacoes', icon: Building2, label: 'Abrigos', hint: 'Lista pública, destaques e selo', count: 'clubs', words: 'ong organizações verificado diretório' },
    { to: '/admin/comunidades', icon: UsersRound, label: 'Comunidades', hint: 'Criar, editar e destacar', words: 'grupos' },
  ]],
  ['Conteúdo e denúncias', 'O que as pessoas publicam e o que foi denunciado.', [
    { to: '/admin/denuncias', icon: AlertTriangle, label: 'Denúncias', hint: 'Maus-tratos e conteúdo impróprio', words: 'moderação abuso' },
    { to: '/admin/pets', icon: PawPrint, label: 'Pets', hint: 'Todos os anúncios', count: 'pets', words: 'animais anúncios' },
  ]],
  ['Comunicação', 'O que a Viralata diz às pessoas.', [
    { to: '/admin/notificacoes', icon: Bell, label: 'Avisos', hint: 'Escrever para todos ou para um grupo', words: 'notificações mensagens' },
    { to: '/admin/aparencia?tab=avisos', icon: MessageSquareText, label: 'Textos dos avisos', hint: 'O que chega sozinho no sino de cada pessoa', flag: FEATURE_FLAG.ADMIN_APPEARANCE_V1, words: 'notificações automáticas sino lembrete mensagem' },
    { to: '/admin/parceiros', icon: Megaphone, label: 'Parceiros', hint: 'Quem anuncia e os banners', words: 'anúncios patrocínio publicidade' },
  ]],
  ['Como a plataforma funciona', 'Mudanças aqui valem para todo mundo na hora.', [
    { to: '/admin/aparencia', icon: Palette, label: 'Aparência e textos', hint: 'Cores, logo, página inicial e frases, com prévia', flag: FEATURE_FLAG.ADMIN_APPEARANCE_V1, words: 'tema layout design fonte imagem botão frase título cor' },
    { to: '/admin/configuracoes', icon: SlidersHorizontal, label: 'Textos e limites', hint: 'Frases do site e quantidades', not: FEATURE_FLAG.ADMIN_APPEARANCE_V1, words: 'configurações botão frase' },
    { to: '/admin/configuracoes', icon: SlidersHorizontal, label: 'Limites', hint: 'Quantidades que aparecem nas telas', flag: FEATURE_FLAG.ADMIN_APPEARANCE_V1, words: 'configurações avisos' },
    { to: '/admin/funcoes', icon: UserCog, label: 'Funções e permissões', hint: 'Cargos dos abrigos e quem pode criar', flag: FEATURE_FLAG.ADMIN_ROLES_V1, words: 'cargo papel equipe acesso criar abrigo comunidade' },
    { to: '/admin/flags', icon: ToggleRight, label: 'Recursos', hint: 'Ligar e desligar, por assunto', words: 'flags funcionalidades novidades' },
  ]],
  ['Acompanhamento', 'O que aconteceu e quanto a plataforma cresceu.', [
    { to: '/admin/auditoria', icon: ScrollText, label: 'Histórico de ações', hint: 'Quem fez o quê, e quando', words: 'auditoria log registro' },
    { to: '/admin/acessos', icon: KeyRound, label: 'Acessos com justificativa', hint: 'Quando a administração entrou em lugar alheio, e por quê', flag: FEATURE_FLAG.ADMIN_ENTRY_V1, words: 'justificativa registro entrada lgpd' },
    { to: '/admin/metricas', icon: BarChart3, label: 'Números', hint: 'Adoções, contas e denúncias por mês', words: 'métricas gráficos relatório' },
    { to: '/admin/mock-data', icon: Database, label: 'Dados de demonstração', hint: 'Colocar e tirar exemplos', flag: FEATURE_FLAG.MOCK_DATA_PANEL, words: 'mock teste' },
  ]],
]);

/** Está no painel com os recursos ligados agora? */
export const isOpen = (link, flags) => (!link.flag || Boolean(flags?.[link.flag])) && !(link.not && flags?.[link.not]);

const fold = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const placeOf = (x) => [x.city, x.state].filter(Boolean).join(' / ');

/** "ana@gmail.com" vira "an•••@gmail.com": dá para reconhecer a conta sem expor o contato. */
export function maskEmail(email) {
  const [name, domain] = String(email || '').split('@');
  return domain ? `${name.slice(0, name.length > 3 ? 2 : 1)}•••@${domain}` : '';
}

/** Sem nome no perfil, o e-mail mascarado ainda diz de quem é a conta. */
export const personName = (u) => u?.full_name || u?.platform_name || maskEmail(u?.email) || 'Sem nome';

const PER_KIND = 6;

/**
 * Busca única do painel. Todas as palavras digitadas precisam aparecer.
 * @returns {Array<{ title: string, total: number, items: Array<{ key, to, label, hint }> }>} só os grupos com resultado
 */
export function searchAdmin(term, { users = [], clubs = [], communities = [], flags = {} } = {}) {
  const words = fold(term).split(/\s+/).filter(Boolean);
  if (words.join('').length < 2) return [];
  const match = (...texts) => { const text = fold(texts.join(' ')); return words.every((w) => text.includes(w)); };
  const screens = ADMIN_SECTIONS.flatMap(([, , links]) => links).filter((l) => isOpen(l, flags));
  const groups = [
    ['Telas', screens.filter((l) => match(l.label, l.hint, l.words)).map((l) => ({ key: l.to, to: l.to, label: l.label, hint: l.hint }))],
    ['Pessoas', users.filter((u) => match(u.full_name, u.platform_name, u.email, u.city)).map((u) => (
      { key: u.id, to: `/admin/usuarios/${u.id}`, label: personName(u), hint: [maskEmail(u.email), placeOf(u)].filter(Boolean).join(' · ') }))],
    ['Abrigos', clubs.filter((c) => match(c.name, c.city, c.state)).map((c) => ({ key: c.id, to: `/admin/organizacoes/${c.id}`, label: c.name || 'Sem nome', hint: placeOf(c) }))],
    ['Comunidades', communities.filter((c) => match(c.name, c.city, c.state)).map((c) => ({ key: c.id, to: `/admin/comunidades/${c.id}`, label: c.name || 'Sem nome', hint: placeOf(c) }))],
    ['Recursos', Object.entries(FEATURE_FLAG_META).filter(([, m]) => match(m.label, m.description)).map(([key, m]) => (
      { key, to: `/admin/flags?busca=${encodeURIComponent(m.label)}`, label: m.label, hint: flags[key] ? 'Ligado' : 'Desligado' }))],
  ];
  return groups.filter(([, items]) => items.length).map(([title, items]) => ({ title, total: items.length, items: items.slice(0, PER_KIND) }));
}

/** Tudo o que espera decisão em uma fila só, do mais antigo ao mais novo. */
export function buildQueue({ reports = [], seals = [], clubs = [] } = {}) {
  const at = (value) => parseTimestamp(value)?.getTime() || 0;
  return [
    ...reports.filter((r) => r.status === 'pending').map((r) => (
      { key: `r:${r.id}`, kind: 'Denúncia', label: reportTitle(r), detail: String(r.description || '').split('\n')[0], to: '/admin/denuncias', at: at(r.created_at) })),
    ...seals.map((s) => (
      { key: `s:${s.club_id}`, kind: 'Selo verificado', label: s.club_name || 'Abrigo', detail: 'Pediu o selo. Confira se existe e quem responde por ele.', to: '/admin/organizacoes', at: Number(s.requested_at_ms) || 0 })),
    ...clubs.filter((c) => c.directory_status === 'review').map((c) => (
      { key: `c:${c.id}`, kind: 'Abrigo em revisão', label: c.name || 'Abrigo', detail: 'Está fora da lista pública até você decidir.', to: `/admin/organizacoes/${c.id}`, at: at(c.created_at) })),
  ].sort((a, b) => a.at - b.at);
}

const F = FEATURE_FLAG;
const S = SHELTER_FEATURE_FLAG;

/** Recursos por assunto. O que não estiver aqui é ferramenta de abrigo. */
const FLAG_GROUPS = [
  ['Navegação e perfil', [F.V4_PERSONA_ENABLED, F.PLACES_V1, F.ADOPTION_OPTIONAL_V1, F.MY_AREA_V1, F.MANAGE_AREA_V1, F.ROLE_GUIDES_V1, F.ADMIN_HUB_V1, F.ADMIN_ENTRY_V1, F.ADMIN_APPEARANCE_V1, F.ADMIN_ROLES_V1,
    F.V4_PERSONA_SELECTION, F.V4_PERSONA_SWITCHER, F.V4_PERSONA_DONOR, F.V4_PERSONA_SHELTER_STAFF, F.V4_PERSONA_COMMUNITY_STAFF, F.V4_PERSONA_VOLUNTEER]],
  ['Para todo mundo', [F.HELP_CENTER_V1, F.CHAT_BLOCK_V1, F.EVENT_ACTIONS_V1, F.PIX_QR_V1, F.OFFLINE_BANNER_V1, F.PLATFORM_MARKETPLACE_V1, S.SHELTER_LEGAL_TERMS_V1,
    S.SHELTER_FCM_V1, S.SHELTER_ACTIONABLE_NOTIFICATIONS_V1, S.VOLUNTEER_HOURS_PDF_V1]],
  ['Aparência e anúncios', [F.PAGE_HERO_ENABLED, F.STANDARDIZED_PAGE_LAYOUT, F.PUBLIC_PARTNER_BANNERS_V1, F.AD_SLOTS]],
  ['Administração', [F.MOCK_DATA_PANEL]],
];

/** @param {Array<{ key: string }>} flags @returns {Array<[string, Array]>} grupos na ordem acima, sem os vazios */
export function groupFlags(flags) {
  const listed = new Set(FLAG_GROUPS.flatMap(([, keys]) => keys));
  const byKey = new Map(flags.map((f) => [f.key, f]));
  return [
    ...FLAG_GROUPS.map(([title, keys]) => [title, keys.map((k) => byKey.get(k)).filter(Boolean)]),
    ['Ferramentas dos abrigos', flags.filter((f) => !listed.has(f.key))],
  ].filter(([, items]) => items.length);
}

const NEEDS = {
  [F.PLACES_V1]: F.V4_PERSONA_ENABLED,
  [F.ADOPTION_OPTIONAL_V1]: F.PLACES_V1,
  [F.MY_AREA_V1]: F.PLACES_V1,
  [F.MANAGE_AREA_V1]: F.PLACES_V1,
  [F.ADMIN_ENTRY_V1]: F.ADMIN_HUB_V1,
  [F.ADMIN_APPEARANCE_V1]: F.ADMIN_HUB_V1,
  [F.ADMIN_ROLES_V1]: F.ADMIN_HUB_V1,
};

/** Nome do recurso que precisa estar ligado antes deste e ainda não está, ou null. */
export function missingFor(key, isOn) {
  for (let need = NEEDS[key]; need; need = NEEDS[need]) if (!isOn(need)) return FEATURE_FLAG_META[need].label;
  return null;
}
