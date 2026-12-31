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
  COMMUNITY_EVENT_DETAIL_V1: 'community_event_detail_v1',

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

  ADMIN_PARTNER_SPACES_V1: 'admin_partner_spaces_v1',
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

  // ─── V4 · PERSONAS (separa plataforma em 6 acessos dedicados) ─────────
  // D-PERSONA-FLAG-GRADUAL (2026-08-03): cada flag = 1 sub-fase.
  // Default OFF em todas — owner liga quando estiver pronto.
  // Ver docs/PLAN_PERSONAS_V4.md v1.1 e docs/AI_GUIDE/13-DECISIONS.md §16.
  V4_PERSONA_ENABLED: 'v4_persona_enabled',                 // Master switch
  V4_PERSONA_ADOPTER: 'v4_persona_adopter',                 // Persona 1
  V4_PERSONA_DONOR: 'v4_persona_donor',                     // Persona 2
  V4_PERSONA_SHELTER_STAFF: 'v4_persona_shelter_staff',     // Persona 3
  V4_PERSONA_COMMUNITY_STAFF: 'v4_persona_community_staff', // Persona 4
  V4_PERSONA_VOLUNTEER: 'v4_persona_volunteer',             // Persona 5
  V4_PERSONA_PLATFORM_ADMIN: 'v4_persona_platform_admin',   // Persona 6
  V4_PERSONA_SWITCHER: 'v4_persona_switcher',               // Botão switch TopBar
  V4_PERSONA_SELECTION: 'v4_persona_selection',             // Tela /acesso primeiro acesso
  V4_PERSONA_VOLUNTEER_POOL: 'v4_persona_volunteer_pool',   // Pool de voluntários Q26
  V4_PERSONA_PET_TRANSFER: 'v4_persona_pet_transfer',       // Transfer pet p/ abrigo Q20
});

/** Metadados de exibição para o painel de flags (admin master). */
export const FEATURE_FLAG_META = Object.freeze({
  [FEATURE_FLAG.AD_SLOTS]: {
    label: 'Espaço de anúncios',
    description:
      'Exibe um card "Conteúdo patrocinado" no feed de pets e no painel de '
      + 'gestão de pets da ONG. Apenas o placeholder visual — não há '
      + 'integração com uma rede de anúncios real. Desligado, nenhum card '
      + 'aparece.',
  },
  [FEATURE_FLAG.PAGE_HERO_ENABLED]: {
    label: 'Cabeçalho-padrão das páginas (PageHero)',
    description:
      'Quando ligada, as páginas que usam `<PageHero>` passam a '
      + 'renderizar o card gradiente laranja→rosa (a cor-padrão da '
      + 'plataforma) com o título da página dentro do card. A Home, a '
      + 'capa da ONG (`ClubDetail`) e a capa de comunidade têm padrões '
      + 'visuais próprios e não são afetadas. Desligada, cada `<PageHero>` '
      + 'se degrada para um cabeçalho simples sem gradiente; páginas '
      + 'ainda não migradas ficam inalteradas. Puramente aditiva.',
  },
  [FEATURE_FLAG.STANDARDIZED_PAGE_LAYOUT]: {
    label: 'Layout-padrão das páginas (largura + espaçamento)',
    description:
      'Quando ligada, todas as páginas autenticadas passam a usar o '
      + 'mesmo wrapper raiz (`arena-page mx-auto max-w-6xl px-5 py-6 '
      + 'pb-12 space-y-6`) — 1152px de largura, 24px de padding '
      + 'lateral e vertical, 24px de gap entre seções. Resolve a '
      + 'inconsistência histórica entre páginas com max-w-3xl/4xl/5xl/6xl, '
      + 'px-4/px-5 e padding responsivo. Exceções mantidas: `Home`, '
      + '`ChatPage` e o topo da `ClubDetail` (que tem `ClubCover`). '
      + 'Desligada, cada página mantém o wrapper original. '
      + 'Puramente aditivo.',
  },

  [FEATURE_FLAG.COMMUNITY_EVENT_DETAIL_V1]: {
    label: 'Comunidade · detalhe de evento + RSVP',
    description:
      'Cria a página pública de evento em /comunidade/:id/eventos/:eventId '
      + 'com painel de participantes e RSVP going/maybe/not_going. '
      + 'Cards de evento na aba Eventos da comunidade ganham link '
      + 'para a página. Sem a flag, cards não são clicáveis. '
      + 'Puramente aditivo.',
  },


  // SHELTER_* (Sistema de Gestão do Abrigo): meta importada de
  // src/modules/shelter/domain/constants.js (não duplica string).
  ...(SHELTER_META
    ? Object.fromEntries(Object.entries(SHELTER_META).map(([k, v]) => [k, v]))
    : {}),

  // ─── V4 PERSONAS (D-PERSONA-FLAG-GRADUAL, Q30) ─────────────────────────
  // Sistema de personas dedicado (Adotante, Doador, Membro Abrigo,
  // Membro Comunidade, Voluntário, Platform Admin). Ver
  // docs/PLAN_PERSONAS_V4.md v1.1, docs/AI_GUIDE/19-V4-PERSONAS-INDEX.md
  // e docs/AI_GUIDE/13-DECISIONS.md §16-17.
  //
  // Ativação: master V4_PERSONA_ENABLED + personas individuais
  // (V4_PERSONA_ADOPTER, V4_PERSONA_DONOR, etc) + features
  // (V4_PERSONA_SWITCHER, V4_PERSONA_SELECTION, etc).
  //
  // Rollout gradual (Q30): 1% → 5% → 25% → 50% → 100% dos usuários.
  [FEATURE_FLAG.V4_PERSONA_ENABLED]: {
    label: 'V4 Personas · Master switch (D-PERSONA-FLAG-GRADUAL, Q30)',
    description:
      'Liga o sistema de personas V4 (6 personas dedicadas: Adotante, '
      + 'Doador, Membro de Abrigo, Membro de Comunidade, Voluntário, '
      + 'Platform Admin). Default OFF. Quando OFF, todas as 6 personas '
      + 'comportam-se como V3 legacy (user = adotante). Para ativar, '
      + 'ligue este master + ao menos uma persona individual. Rollout '
      + 'gradual: 1% → 5% → 25% → 50% → 100% dos usuários (1-2 dias '
      + 'entre cada etapa, monitorar erros via Sentry).',
  },
  [FEATURE_FLAG.V4_PERSONA_ADOPTER]: {
    label: 'V4 Personas · Adotante (D-PERSONA-MULTI, D-PERSONA-FEED-EXCLUSIVE-ADOPTER)',
    description:
      'Persona 1 — Adotante (legacy). Pode ver o feed de pets para '
      + 'adoção. Já é default para qualquer user com profile_completed. '
      + 'Esta flag existe para consistência com as outras 5 personas '
      + 'e para permitir rollback individual. SÓ funciona se '
      + 'V4_PERSONA_ENABLED = true.',
  },
  [FEATURE_FLAG.V4_PERSONA_DONOR]: {
    label: 'V4 Personas · Doador (D-PERSONA-DONOR-ONBOARDING, Q24)',
    description:
      'Persona 2 — Doador. Pode cadastrar pets para doação e gerenciá-'
      + 'los via /dashboard/doador. Onboarding dedicado com 9 campos '
      + '(Q24): donor_motivation, has_donated_before, pets_count, '
      + 'experience_with_species[], experience_years, '
      + 'donor_accepts_home_check, donor_accepts_post_adoption_followup, '
      + 'donor_preferred_contact_method, donor_bio. Pets pessoais '
      + 'existente migram automaticamente (D-PERSONA-MIGRATION-AUTO, '
      + 'Q29).',
  },
  [FEATURE_FLAG.V4_PERSONA_SHELTER_STAFF]: {
    label: 'V4 Personas · Membro de Abrigo (D-PERSONA-MULTI-CLUB, Q17)',
    description:
      'Persona 3 — Membro de abrigo. Pode gerenciar 1+ abrigos (multi-'
      + 'club Q17) via ShelterPicker no TopBar. Entrada por '
      + 'código de convite OU criar novo abrigo (D-PERSONA-SHELTER-'
      + 'ENTRY, Q25). Multi-club: dados isolados por abrigo, troca '
      + 'instantânea entre abrigos no switcher do TopBar.',
  },
  [FEATURE_FLAG.V4_PERSONA_COMMUNITY_STAFF]: {
    label: 'V4 Personas · Membro de Comunidade',
    description:
      'Persona 4 — Membro de comunidade. Pode gerenciar 1+ comunidades. '
      + 'Estrutura análoga a shelter_staff (multi-community). Entrada por '
      + 'CommunityEntry.',
  },
  [FEATURE_FLAG.V4_PERSONA_VOLUNTEER]: {
    label: 'V4 Personas · Voluntário (D-PERSONA-MULTI-ROSTER-ISOLATED, Q18)',
    description:
      'Persona 5 — Voluntário. Pode ser voluntário em 1+ abrigos '
      + '(multi-roster Q18) com dados isolados por abrigo via '
      + 'VolunteerShelterPicker no TopBar. Se não estiver vinculado a '
      + 'nenhum abrigo, entra no POOL encontrável (D-PERSONA-VOLUNTEER-'
      + 'POOL, Q26).',
  },
  [FEATURE_FLAG.V4_PERSONA_PLATFORM_ADMIN]: {
    label: 'V4 Personas · Platform Admin (D-PERSONA-ADMIN-OVERRIDE, Q7, Q9)',
    description:
      'Persona 6 — Platform Admin (admin master). Visível SÓ para user '
      + 'com role=platform_admin. Override total: vê tudo de todas as '
      + 'personas. SÓ pode ser atribuído pelo owner fixo '
      + '(fsalamoni@gmail.com) — D-PERSONA-ADMIN-OWNER-ONLY (Q8). '
      + 'NÃO pode se auto-rebaixar (D-PERSONA-ADMIN-CANNOT-DEMOTE, Q22).',
  },
  [FEATURE_FLAG.V4_PERSONA_SWITCHER]: {
    label: 'V4 Personas · Botão switch no TopBar (D-PERSONA-SWITCHER-VISIBILITY, Q15)',
    description:
      'Mostra o PersonaSwitcher no TopBar (botão dropdown com persona '
      + 'ativa + lista de personas disponíveis). SÓ aparece se user tem '
      + '2+ personas habilitadas (D-PERSONA-SWITCHER-VISIBILITY, Q15). '
      + 'Troca é instantânea, sem confirmação (D-PERSONA-SWITCH-NO-'
      + 'CONFIRM, Q14). Personas incompletas têm badge "Incompleto" '
      + '(D-PERSONA-SWITCHER-INCOMPLETE-BADGE, Q27).',
  },
  [FEATURE_FLAG.V4_PERSONA_SELECTION]: {
    label: 'V4 Personas · Tela /acesso primeiro acesso (D-PERSONA-FIRST-ACCESS-FORCED, Q16)',
    description:
      'Tela PersonaSelection (/acesso) onde o user escolhe a persona '
      + 'inicial. Aparece no primeiro acesso (Q16) e quando user '
      + 'quer adicionar nova persona via switcher. SÓ funciona se '
      + 'V4_PERSONA_ENABLED = true.',
  },
  [FEATURE_FLAG.V4_PERSONA_VOLUNTEER_POOL]: {
    label: 'V4 Personas · Pool de Voluntários (D-PERSONA-VOLUNTEER-POOL, Q26)',
    description:
      'Permite que voluntários sem abrigo vinculado entrem no POOL '
      + 'encontrável (D-PERSONA-VOLUNTEER-POOL, Q26). Abrigos podem '
      + 'buscar/browse para convidar. Filtros: cidade, estado, raio '
      + '(km), espécies. Rota: /voluntarios/pool. Por enquanto, busca '
      + '"Em breve" — integração real pendente.',
  },
  [FEATURE_FLAG.V4_PERSONA_PET_TRANSFER]: {
    label: 'Passar pet pessoal para o abrigo',
    description:
      'Na página do pet, quem anunciou por conta própria e administra um abrigo '
      + 'pode passar o pet para ele, com os interessados e o histórico.',
  },

  [FEATURE_FLAG.MOCK_DATA_PANEL]: {
    label: 'Painel de dados demo (mock data)',
    description:
      'Expõe a rota `/admin/mock-data` com botões para carregar e '
      + 'limpar os conjuntos de dados mockados. Útil para demos, '
      + 'treinamento e validação visual de UX. Os documentos são '
      + 'marcados com `_mock: true`, então a limpeza é precisa e não '
      + 'toca em nada criado por usuários reais. Restrito ao '
      + 'platform_admin. Default ON; pode ser desligado em /admin/flags '
      + '— a página some do menu admin.',
  },

  [FEATURE_FLAG.ADMIN_PARTNER_SPACES_V1]: {
    label: 'Admin · Espaço de Parceiros',
    description: 'Liga o painel admin de parceiros publicitários em /admin/parceiros (CRUD de parceiros, banners com rotação, relatórios e tracking LGPD-compliant).',
  },
  [FEATURE_FLAG.PUBLIC_PARTNER_BANNERS_V1]: {
    label: 'Público · Banners de Parceiros',
    description: 'Liga o componente AdSlotBanner para rotação client-side de banners em posições do app (Feed, Home, Search, Detalhes). Requer parceiros ativos com banners para renderizar.',
  },
  [FEATURE_FLAG.PLATFORM_MARKETPLACE_V1]: {
    label: 'Plataforma · Marketplace geral (/mercado)',
    description:
      'Compila os produtos públicos de todas as lojas dos abrigos numa '
      + 'vitrine única em /mercado, com filtros e ordenação (abrigo, cidade, '
      + 'estado, categoria, preço). Aparece na navegação de todas as personas '
      + 'exceto o acesso de abrigo. Requer `shelter_store_v1` para haver '
      + 'produtos a agregar. Aditivo — desligada, a rota e o item de menu '
      + 'somem. Default OFF.',
  },
  [FEATURE_FLAG.HELP_CENTER_V1]: {
    label: 'Ajuda · Perguntas frequentes e guia do abrigo',
    description:
      'Página /ajuda com respostas curtas que levam à tela certa e o guia do '
      + 'abrigo em oito passos. Aparece no rodapé e no menu. Default OFF.',
  },
  [FEATURE_FLAG.SHELTER_EVENTS_V1]: {
    label: 'Abrigo · Eventos da equipe',
    description:
      'Reuniões, mutirões e confraternizações da equipe do abrigo, com resposta '
      + 'de presença, conversa e certificado em PDF. Aparece na Agenda para quem '
      + 'faz parte de um abrigo. Default OFF.',
  },
  [FEATURE_FLAG.EVENT_ACTIONS_V1]: {
    label: 'Eventos · Como chegar e adicionar à agenda',
    description:
      'Mostra nos eventos e vitrines a rota no Google Maps e o arquivo de '
      + 'agenda (.ics). Sem custo, sem chave e sem gravar nada. Default OFF.',
  },
  [FEATURE_FLAG.PIX_QR_V1]: {
    label: 'PIX · QR Code e copia e cola',
    description:
      'Gera o QR Code e o código copia e cola a partir da chave PIX já '
      + 'cadastrada, nas doações e na loja. Não processa pagamento: o dinheiro '
      + 'vai direto para a chave da ONG. Default OFF.',
  },
  [FEATURE_FLAG.OFFLINE_BANNER_V1]: {
    label: 'Aviso de falta de conexão',
    description: 'Faixa no topo da tela quando o aparelho fica sem internet. Default OFF.',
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
  // TASK-795: SHELTER_HEALTH_RECORDS + SHELTER_MEDICATION + SHELTER_PET_TIMELINE ativados.
  [SHELTER_FEATURE_FLAG.SHELTER_HEALTH_RECORDS]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_MEDICATION]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_PET_TIMELINE]: true,
  // Tabelas operacionais agregadas (Medicações, Consultas, Tratamentos,
  // Vacinas, Cuidados, Adoções, Devoluções). Substitui Prontuário/Timeline.
  // ATIVADA após validação (build/lint/typecheck/2399 testes OK). Pode ser
  // desligada a qualquer momento em /admin/flags sem regressão.
  [SHELTER_FEATURE_FLAG.SHELTER_PET_OPS_TABLES_V1]: true,
  // TASK-796: SHELTER_FOSTER ativado.
  [SHELTER_FEATURE_FLAG.SHELTER_FOSTER]: true,
  // TASK-797: SHELTER_EXHIBITIONS + SHELTER_REPORTS + SHELTER_INDICATORS ativados.
  [SHELTER_FEATURE_FLAG.SHELTER_EXHIBITIONS]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_REPORTS]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_INDICATORS]: true,
  // TASK-790: SHELTER_DONATIONS ativado.
  [SHELTER_FEATURE_FLAG.SHELTER_DONATIONS]: true,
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
  [SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEERS_V2]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_SMART_SEARCH]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_LEGAL_TERMS_V1]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_SECURITY_HARDENING]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_FCM_V1]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_STORE_V1]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_STORE_V2]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_ACTIONABLE_NOTIFICATIONS_V1]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_TEAM_V2]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_FOSTER_V2]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_MURAL_V2]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_EXHIBITION_OPS_V1]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_DOCUMENTS_V1]: true,
  [SHELTER_FEATURE_FLAG.SHELTER_ADOPTER_DASHBOARD_V1]: true,
  // Community flags:
  [FEATURE_FLAG.COMMUNITY_EVENT_DETAIL_V1]: false,

  [FEATURE_FLAG.MOCK_DATA_PANEL]: true,

  [FEATURE_FLAG.ADMIN_PARTNER_SPACES_V1]: true,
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

  // ─── V4 PERSONAS — TODAS default OFF (D-PERSONA-FLAG-GRADUAL) ────────
  [FEATURE_FLAG.V4_PERSONA_ENABLED]: false,
  [FEATURE_FLAG.V4_PERSONA_ADOPTER]: false,
  [FEATURE_FLAG.V4_PERSONA_DONOR]: false,
  [FEATURE_FLAG.V4_PERSONA_SHELTER_STAFF]: false,
  [FEATURE_FLAG.V4_PERSONA_COMMUNITY_STAFF]: false,
  [FEATURE_FLAG.V4_PERSONA_VOLUNTEER]: false,
  [FEATURE_FLAG.V4_PERSONA_PLATFORM_ADMIN]: false,
  [FEATURE_FLAG.V4_PERSONA_SWITCHER]: false,
  [FEATURE_FLAG.V4_PERSONA_SELECTION]: false,
  [FEATURE_FLAG.V4_PERSONA_VOLUNTEER_POOL]: false,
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