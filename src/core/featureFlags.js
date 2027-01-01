import { SHELTER_FEATURE_FLAG, SHELTER_FEATURE_FLAG_META as SHELTER_META } from '@/modules/shelter/domain/constants';

/**
 * Catálogo de feature flags da plataforma.
 *
 * As flags são guardadas em um único documento do Firestore
 * (`platform_settings/global`, campo `feature_flags`) e podem ser ligadas/
 * desligadas em tempo de execução pelo admin master.
 *
 * TODAS as flags nascem DESLIGADAS (`false`). Enquanto uma flag está desligada
 * a funcionalidade associada fica completamente invisível e inerte — nada do
 * comportamento já existente é alterado. Isso garante que estas implementações
 * sejam puramente aditivas.
 */

export const FEATURE_FLAG = Object.freeze({
  /**
   * Espaço de anúncios: exibe um card "Conteúdo patrocinado" não intrusivo no
   * feed de pets e no painel de gestão de pets da ONG. Não há integração real
   * com uma rede de anúncios — é apenas o placeholder visual/estrutural,
   * pronto para receber um script de ads futuramente. Aditivo — desligado,
   * nenhum card aparece.
   */
  AD_SLOTS: 'ad_slots',

  /**
   * Cabeçalho-padrão das páginas (PageHero): quando ligada, as páginas que
   * já usam o componente `<PageHero>` (e as que forem migradas) passam a
   * renderizar o card gradiente laranja→rosa com o título da página DENTRO
   * do card, em vez de um h1 simples sem painel. O gradiente usa as CSS
   * vars `--cover-from`/`--cover-to` (`src/index.css`), que por padrão são
   * laranja→rosa (a cor-padrão da plataforma). A `<ClubDetail>` (capa da
   * ONG) e a `<Home>` (landing de marketing) ficam de fora — elas têm
   * padrões visuais próprios. Desligada, cada `<PageHero>` se degrada
   * para um `<header>` simples sem gradiente; páginas que ainda não usam
   * `<PageHero>` permanecem inalteradas. É puramente aditiva.
   */
  PAGE_HERO_ENABLED: 'page_hero_enabled',

  /**
   * Layout-padrão das páginas (largura, padding e espaçamento uniformes):
   * quando ligada, todas as páginas autenticadas passam a compartilhar o
   * mesmo wrapper raiz (`arena-page mx-auto max-w-6xl px-5 py-6 pb-12
   * space-y-6`) — 1152px de largura, 24px lateral e de topo, 24px de gap
   * entre seções filhas. Resolve as inconsistências históricas entre
   * páginas (algumas max-w-3xl, outras max-w-5xl, outras px-4, outras
   * px-5, outras com padding responsivo sm:px-6 lg:px-8). A navegação
   * entre páginas passa a sentir o mínimo de diferença estrutural.
   * Exceções controladas (mantidas como estão): `Home` e `ChatPage`
   * (full-bleed / split-pane) e o `success` de `ClubDetail` (a
   * `ClubCover` assume o topo com pt-0). Desligada, cada página mantém
   * seu wrapper original — puramente aditivo.
   */
  STANDARDIZED_PAGE_LAYOUT: 'standardized_page_layout',

  /**
   * Detalhe público de evento de comunidade: rota /comunidade/:id/eventos/:eventId
   * com painel de participantes e RSVP (going/maybe/not_going). Cards de evento
   * na EventsTab ganham link para a página. Aditivo — desligado, sem mudança.
   */

  // ─── Sistema de Gestão do Abrigo (Fases 0-21) ───────────────────────────
  // Cada flag = 1 fase do SHELTER_MGMT_ROADMAP. Default OFF.
  // Guard against circular import (constants.js → featureFlags.js → constants.js)
  ...(SHELTER_FEATURE_FLAG ? Object.values(SHELTER_FEATURE_FLAG).reduce(
    (acc, key) => ({ ...acc, [key]: key }),
    {},
  ) : {}),

  /**
   * Painel de dados demo: quando ligada, expõe a rota `/admin/mock-data`
   * com botões para carregar e limpar os conjuntos de dados mockados
   * que vivem em `src/mocks/`. Os documentos são marcados com
   * `_mock: true` para permitir a limpeza precisa sem tocar em nada
   * criado por usuários reais. Útil para demos, treinamento,
   * validação visual de UX com dados realistas e testes de fluxo
   * ponta-a-ponta sem precisar popular manualmente cada coleção.
   *
   * Restrito ao platform_admin (a própria rota tem `AdminRoute`).
   * Default ON no projeto (uso pessoal do admin master). Pode ser
   * desligada em /admin/flags — a página some do menu admin.
   */
  MOCK_DATA_PANEL: 'mock_data_panel',

  PUBLIC_PARTNER_BANNERS_V1: 'public_partner_banners_v1',

  /**
   * Marketplace geral da plataforma: rota `/mercado` que compila os produtos
   * públicos de TODAS as lojas dos abrigos num só lugar, com filtros e
   * ordenação (por abrigo, cidade, estado, categoria, preço). Aparece na
   * navegação de TODAS as personas MENOS o acesso de abrigo (shelter_staff).
   * Depende, na prática, da flag `shelter_store_v1` (é ela que produz os
   * produtos que o marketplace agrega). Aditivo — desligada, a rota e o item
   * de navegação somem. Default OFF.
   */
  PLATFORM_MARKETPLACE_V1: 'platform_marketplace_v1',

  // ─── Reaproveitado de pickleball/caocipp (2026-12-30) — default OFF ───
  HELP_CENTER_V1: 'help_center_v1',       // perguntas frequentes e guia do abrigo
  SHELTER_EVENTS_V1: 'shelter_events_v1', // eventos da equipe do abrigo
  EVENT_ACTIONS_V1: 'event_actions_v1',   // "Como chegar" + "Adicionar à agenda"
  PIX_QR_V1: 'pix_qr_v1',                 // QR e copia-e-cola a partir da chave PIX
  OFFLINE_BANNER_V1: 'offline_banner_v1', // faixa "sem conexão"
  CHAT_BLOCK_V1: 'chat_block_v1',         // bloquear uma pessoa nas conversas

  /**
   * Um seletor só, "Onde você está", e menus por lugar (área da pessoa, abrigos,
   * comunidades, Administração). Substitui os três seletores e a troca de acesso
   * sem aviso. Depende de V4_PERSONA_ENABLED. Ver core/domain/places.js.
   */
  PLACES_V1: 'places_v1',

  /** Conta sem adoção, para quem só cuida de abrigo ou comunidade. Depende de PLACES_V1. Ver core/hooks/useAdoption.js. */
  ADOPTION_OPTIONAL_V1: 'adoption_optional_v1',

  /** /perfil organizado por função. Depende de PLACES_V1. Ver pages/MyArea.jsx. */
  MY_AREA_V1: 'my_area_v1',

  /** Gestão separada das páginas públicas. Depende de PLACES_V1. Ver components/nav/ManageBar.jsx. */
  MANAGE_AREA_V1: 'manage_area_v1',

  /** Painel da administração por assunto, com busca, fila única e fichas. Ver modules/admin/domain/adminMap.js. */
  ADMIN_HUB_V1: 'admin_hub_v1',

  /** Entrada em abrigo, comunidade ou perfil alheio com justificativa registrada. Ver core/services/adminEntryService.js. */
  ADMIN_ENTRY_V1: 'admin_entry_v1',

  /** Cores, forma, logo, página inicial e textos mudados pela administração, com prévia e histórico. Ver core/domain/appearance.js. */
  ADMIN_APPEARANCE_V1: 'admin_appearance_v1',

  /** Cargos prontos para os abrigos e quem pode criar abrigo e comunidade. Ver core/domain/roles.js. */
  ADMIN_ROLES_V1: 'admin_roles_v1',

  /** Ajuda separada por função e três passos na primeira visita. Ver core/domain/guides.js. */
  ROLE_GUIDES_V1: 'role_guides_v1',

  // ─── V4 · PERSONAS (separa plataforma em 6 acessos dedicados) ─────────
  // D-PERSONA-FLAG-GRADUAL (2026-08-03): cada flag = 1 sub-fase.
  // Default OFF em todas — owner liga quando estiver pronto.
  // Ver docs/PLAN_PERSONAS_V4.md v1.1 e docs/AI_GUIDE/13-DECISIONS.md §16.
  V4_PERSONA_ENABLED: 'v4_persona_enabled',                 // Master switch
  V4_PERSONA_DONOR: 'v4_persona_donor',                     // Persona 2
  V4_PERSONA_SHELTER_STAFF: 'v4_persona_shelter_staff',     // Persona 3
  V4_PERSONA_COMMUNITY_STAFF: 'v4_persona_community_staff', // Persona 4
  V4_PERSONA_VOLUNTEER: 'v4_persona_volunteer',             // Persona 5
  V4_PERSONA_SWITCHER: 'v4_persona_switcher',               // Botão switch TopBar
  V4_PERSONA_SELECTION: 'v4_persona_selection',             // Tela /acesso primeiro acesso
  V4_PERSONA_PET_TRANSFER: 'v4_persona_pet_transfer',       // Transfer pet p/ abrigo Q20
});

/** Metadados de exibição para o painel de flags (admin master). */
export const FEATURE_FLAG_META = Object.freeze({
  [FEATURE_FLAG.AD_SLOTS]: {
    label: 'Anúncios de rede',
    description: 'Mostra na lista de pets anúncios de uma rede, como o Google AdSense. Enquanto nenhuma rede estiver configurada, não aparece nada.',
  },
  [FEATURE_FLAG.PAGE_HERO_ENABLED]: {
    label: 'Cabeçalho colorido nas páginas',
    description: 'Título das páginas dentro da faixa com as cores da marca. Desligado, vira um título simples.',
  },
  [FEATURE_FLAG.STANDARDIZED_PAGE_LAYOUT]: {
    label: 'Mesma largura em todas as páginas',
    description: 'Todas as páginas usam a mesma largura e os mesmos espaços.',
  },
  // Recursos do abrigo: textos em src/modules/shelter/domain/constants.js.
  ...(SHELTER_META || {}),
  [FEATURE_FLAG.V4_PERSONA_ENABLED]: {
    label: 'Perfis de uso',
    description: 'Cada pessoa usa a plataforma como adotante, doador, equipe de abrigo, comunidade ou voluntário, com menus próprios. Os outros recursos de perfil dependem deste.',
  },
  [FEATURE_FLAG.V4_PERSONA_DONOR]: {
    label: 'Perfis de uso: quem doa um pet',
    description: 'Painel para quem tem um pet para doar. Depende de Perfis de uso.',
  },
  [FEATURE_FLAG.V4_PERSONA_SHELTER_STAFF]: {
    label: 'Perfis de uso: equipe de abrigo',
    description: 'Menus do abrigo e troca rápida para quem participa de mais de um. Depende de Perfis de uso.',
  },
  [FEATURE_FLAG.V4_PERSONA_COMMUNITY_STAFF]: {
    label: 'Perfis de uso: comunidade',
    description: 'Menus para quem cuida de uma comunidade. Depende de Perfis de uso.',
  },
  [FEATURE_FLAG.V4_PERSONA_VOLUNTEER]: {
    label: 'Perfis de uso: voluntário',
    description: 'Menus para quem é voluntário em um ou mais abrigos. Depende de Perfis de uso.',
  },
  [FEATURE_FLAG.V4_PERSONA_SWITCHER]: {
    label: 'Perfis de uso: botão de trocar',
    description: 'Botão no topo para mudar de perfil, para quem tem mais de um. Depende de Perfis de uso.',
  },
  [FEATURE_FLAG.V4_PERSONA_SELECTION]: {
    label: 'Perfis de uso: escolha na chegada',
    description: 'No primeiro acesso, a pessoa diz o que veio fazer. Depende de Perfis de uso.',
  },
  [FEATURE_FLAG.V4_PERSONA_PET_TRANSFER]: {
    label: 'Passar pet pessoal para o abrigo',
    description: 'Na página do pet, quem anunciou por conta própria e administra um abrigo pode passar o pet para ele, com os interessados e o histórico.',
  },
  [FEATURE_FLAG.MOCK_DATA_PANEL]: {
    label: 'Dados de demonstração',
    description: 'Mostra, na Administração, a tela que coloca e tira pets, abrigos e pessoas de exemplo.',
  },
  [FEATURE_FLAG.PUBLIC_PARTNER_BANNERS_V1]: {
    label: 'Parceiros: banners para o público',
    description: 'Mostra os banners que estão no ar na lista de pets, na página do pet e na página da comunidade. O cadastro fica em Administração, Parceiros.',
  },
  [FEATURE_FLAG.PLATFORM_MARKETPLACE_V1]: {
    label: 'Mercado com as lojas dos abrigos',
    description: 'Reúne em uma página só os produtos de todos os abrigos, com busca e filtros. Depende da Loja do abrigo.',
  },
  [FEATURE_FLAG.HELP_CENTER_V1]: {
    label: 'Ajuda',
    description: 'Perguntas frequentes e o guia do abrigo em oito passos, no rodapé e no menu.',
  },
  [FEATURE_FLAG.SHELTER_EVENTS_V1]: {
    label: 'Eventos da equipe do abrigo',
    description: 'Reuniões, mutirões e confraternizações, com resposta de presença, conversa e certificado em PDF. Aparece na Agenda.',
  },
  [FEATURE_FLAG.CHAT_BLOCK_V1]: {
    label: 'Conversas: bloquear uma pessoa',
    description: 'Quem bloqueia para de receber mensagens daquela pessoa e pode desbloquear quando quiser. Grupos e conversas com abrigos não mudam.',
  },
  [FEATURE_FLAG.PLACES_V1]: {
    label: 'Lugares: seletor único e menus novos',
    description: 'Um seletor mostra onde a pessoa está (Minha área, cada abrigo, cada comunidade, Administração) e cada lugar tem o seu menu. Substitui os botões de trocar perfil e de trocar abrigo. Depende de Perfis de uso.',
  },
  [FEATURE_FLAG.ADOPTION_OPTIONAL_V1]: {
    label: 'Adoção opcional',
    description: 'Quem entra para cuidar de um abrigo ou de uma comunidade pode usar a conta sem feed, favoritos e pedidos de adoção, e ligar a adoção depois. Contas atuais continuam com a adoção ligada. Depende de Lugares.',
  },
  [FEATURE_FLAG.MY_AREA_V1]: {
    label: 'Minha área',
    description: 'O perfil passa a mostrar o que precisa da pessoa, o que é dela, os abrigos e comunidades com o papel e o que cada um permite, e a conta. Depende de Lugares.',
  },
  [FEATURE_FLAG.MANAGE_AREA_V1]: {
    label: 'Gestão separada da página pública',
    description: 'A comunidade ganha uma tela só de gestão, e toda tela interna abre com uma faixa que diz o papel da pessoa e leva à página pública. Depende de Lugares.',
  },
  [FEATURE_FLAG.ADMIN_HUB_V1]: {
    label: 'Painel da administração novo',
    description: 'Uma busca para achar qualquer pessoa, abrigo, comunidade ou ajuste, uma fila só com o que espera decisão, e uma ficha para cada pessoa e lugar. Só a administração vê a mudança.',
  },
  [FEATURE_FLAG.ADMIN_ENTRY_V1]: {
    label: 'Entrar com justificativa',
    description: 'Na ficha, a administração entra na gestão de um abrigo ou comunidade, ou vê os dados de uma pessoa, por 60 minutos e com o motivo registrado. Depende do painel da administração novo.',
  },
  [FEATURE_FLAG.ADMIN_APPEARANCE_V1]: {
    label: 'Aparência e textos',
    description: 'A administração muda cores, cantos, logo, ordem da página inicial e os principais textos, vê o resultado antes e volta a uma versão anterior. Depende do painel da administração novo. Desligado, o site usa a aparência original.',
  },
  [FEATURE_FLAG.ROLE_GUIDES_V1]: {
    label: 'Guia de cada função',
    description: 'A Ajuda fica separada por função (adotar, ser voluntário, equipe de abrigo, comunidade), e cada função mostra três passos na primeira visita.',
  },
  [FEATURE_FLAG.ADMIN_ROLES_V1]: {
    label: 'Funções e permissões',
    description: 'O abrigo dá um cargo pronto à pessoa em um toque, e a administração edita esses cargos e diz se qualquer conta pode criar abrigo e comunidade. Depende do painel da administração novo.',
  },
  [FEATURE_FLAG.EVENT_ACTIONS_V1]: {
    label: 'Eventos: como chegar e agenda',
    description: 'Rota no mapa e botão de adicionar à agenda nos eventos e nas feiras de adoção.',
  },
  [FEATURE_FLAG.PIX_QR_V1]: {
    label: 'PIX com QR Code',
    description: 'QR Code e copia e cola nas doações e na loja. O dinheiro vai direto para a chave do abrigo.',
  },
  [FEATURE_FLAG.OFFLINE_BANNER_V1]: {
    label: 'Aviso de falta de conexão',
    description: 'Faixa no topo da tela quando o aparelho fica sem internet.',
  },
});

/**
 * Valor padrão das flags. Flags de UX e correção de bug nascem LIGADAS
 * (já entregam valor: mural com likes, explicação de bloqueio na adoção,
 * mural admin para criadores de comunidade, e o fix do feed). O admin pode
 * desligar a qualquer momento no /admin/flags — a chave continua existindo
 * no Firestore. Flags estruturais/placeholders (ex: AD_SLOTS) nascem
 * desligadas — não há conteúdo real por trás.
 */
export const DEFAULT_FEATURE_FLAGS = Object.freeze({
  [FEATURE_FLAG.AD_SLOTS]: false,
  [FEATURE_FLAG.PAGE_HERO_ENABLED]: false,
  [FEATURE_FLAG.STANDARDIZED_PAGE_LAYOUT]: false,

  ...(SHELTER_FEATURE_FLAG
    ? Object.fromEntries(Object.values(SHELTER_FEATURE_FLAG).map((k) => [k, false]))
    : {}),

  // === SHELTER flags ativados (DEVEM vir DEPOIS do spread acima) ===
  // TASK-792: SHELTER_DASHBOARD ativado.
  [SHELTER_FEATURE_FLAG.SHELTER_DASHBOARD]: true,
  // TASK-794: SHELTER_VOLUNTEERS + SHELTER_VOLUNTEER_PROFILE_V1 ativados.
  [SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEERS]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEER_PROFILE_V1]: true,
  // Saúde dos pets (remédios, consultas, tratamentos, vacinas e cuidados).
  [SHELTER_FEATURE_FLAG.SHELTER_HEALTH_RECORDS]: true,
  // TASK-796: SHELTER_FOSTER ativado.
  [SHELTER_FEATURE_FLAG.SHELTER_FOSTER]: true,
  // TASK-797: SHELTER_EXHIBITIONS + SHELTER_REPORTS ativados.
  [SHELTER_FEATURE_FLAG.SHELTER_EXHIBITIONS]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_REPORTS]: true,
  // TASK-791: SHELTER_FINANCE ativado.
  [SHELTER_FEATURE_FLAG.SHELTER_FINANCE]: true,
  // ─── CUTOVER SHELTER (2026-08-30) ───────────────────────────────────────
  // O administrador da plataforma pediu que TODAS as features do abrigo
  // (desenvolvidas nos últimos PRs) fiquem ativas por default, na versão
  // mais nova. Estas flags são aditivas e auto-gated (cada tela verifica a
  // própria flag). `shelter_foundation` é o portão-mestre que habilita as
  // abas do painel do abrigo. Podem ser desligadas em /admin/flags sem
  // migração de dados.
  [SHELTER_FEATURE_FLAG.SHELTER_FOUNDATION]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_ADOPTION_WORKFLOW]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_SMART_SEARCH]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_LEGAL_TERMS_V1]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_SECURITY_HARDENING]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_FCM_V1]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_STORE_V1]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_ACTIONABLE_NOTIFICATIONS_V1]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_DOCUMENTS_V1]: true,
  // Community flags:

  [FEATURE_FLAG.MOCK_DATA_PANEL]: true,

  [FEATURE_FLAG.PUBLIC_PARTNER_BANNERS_V1]: true,

  // Loja do Abrigo + Marketplace da plataforma — ambos default OFF (feature
  // nova, puramente aditiva). O abrigo ainda precisa ligar a própria loja
  // nas Configurações da loja para expô-la.
  [FEATURE_FLAG.PLATFORM_MARKETPLACE_V1]: false,

  [FEATURE_FLAG.HELP_CENTER_V1]: false,
  [FEATURE_FLAG.SHELTER_EVENTS_V1]: false,
  [FEATURE_FLAG.EVENT_ACTIONS_V1]: false,
  [FEATURE_FLAG.PIX_QR_V1]: false,
  [FEATURE_FLAG.OFFLINE_BANNER_V1]: false,
  [FEATURE_FLAG.CHAT_BLOCK_V1]: false,
  [FEATURE_FLAG.PLACES_V1]: false,
  [FEATURE_FLAG.ADOPTION_OPTIONAL_V1]: false,
  [FEATURE_FLAG.MY_AREA_V1]: false,
  [FEATURE_FLAG.MANAGE_AREA_V1]: false,
  [FEATURE_FLAG.ADMIN_HUB_V1]: false,
  [FEATURE_FLAG.ADMIN_ENTRY_V1]: false,
  [FEATURE_FLAG.ADMIN_APPEARANCE_V1]: false,
  [FEATURE_FLAG.ADMIN_ROLES_V1]: false,
  [FEATURE_FLAG.ROLE_GUIDES_V1]: false,

  // ─── V4 PERSONAS — TODAS default OFF (D-PERSONA-FLAG-GRADUAL) ────────
  [FEATURE_FLAG.V4_PERSONA_ENABLED]: false,
  [FEATURE_FLAG.V4_PERSONA_DONOR]: false,
  [FEATURE_FLAG.V4_PERSONA_SHELTER_STAFF]: false,
  [FEATURE_FLAG.V4_PERSONA_COMMUNITY_STAFF]: false,
  [FEATURE_FLAG.V4_PERSONA_VOLUNTEER]: false,
  [FEATURE_FLAG.V4_PERSONA_SWITCHER]: false,
  [FEATURE_FLAG.V4_PERSONA_SELECTION]: false,
  [FEATURE_FLAG.V4_PERSONA_PET_TRANSFER]: false,
});

/**
 * CUTOVER 2026-08-30 — "versão mais nova" da plataforma.
 *
 * Lista das flags do abrigo que nascem ligadas. O admin da plataforma
 * pediu que TUDO isto nasça LIGADO na versão no ar.
 *
 * Além de virarem `true` por default (ver DEFAULT_FEATURE_FLAGS acima),
 * estas flags são forçadas UMA ÚNICA VEZ para `true` na migração de flags
 * (`migrateLegacyFlags`, gate `CUTOVER_NEWEST_VERSION`). Isso é necessário
 * porque contas que já visitaram `/admin/flags` têm o mapa COMPLETO de
 * flags persistido no Firestore (inclusive estas em `false`), e o valor
 * persistido vence o default. Após o cutover ser aplicado e persistido,
 * o admin volta a ter controle total (pode desligar qualquer uma).
 *
 * A lista é derivada dos defaults para se manter em sincronia sozinha:
 *  - toda flag do abrigo (`SHELTER_FEATURE_FLAG`) que é default `true`.
 * As V4 Personas não entram (não são default `true`; rollout gradual).
 */
export const NEWEST_VERSION_CUTOVER_FLAGS = Object.freeze(
  Object.values(SHELTER_FEATURE_FLAG).filter((v) => DEFAULT_FEATURE_FLAGS[v] === true),
);

/**
 * Normaliza um mapa de flags vindo do Firestore, garantindo booleanos e
 * preenchendo as ausentes com `false`. Ignora chaves desconhecidas.
 * @param {Record<string, unknown>|null|undefined} raw
 * @returns {Record<string, boolean>}
 */
export function normalizeFeatureFlags(raw) {
  const out = { ...DEFAULT_FEATURE_FLAGS };
  if (raw && typeof raw === 'object') {
    Object.values(FEATURE_FLAG).forEach((key) => {
      if (typeof raw[key] === 'boolean') out[key] = raw[key];
    });
  }


  return out;
}