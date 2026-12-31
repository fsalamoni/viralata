/**
 * @fileoverview Constantes compartilhadas do Sistema de Gestão do Abrigo.
 *
 * Cada feature nova do shelter tem sua própria flag `SHELTER_*` (default
 * OFF). Quando o admin liga uma flag, as constantes, services e UI
 * correspondentes passam a ser usados.
 *
 * Convênção de nomenclatura:
 *  - Enums em SNAKE_UPPER (compatível com Firestore)
 *  - Labels em pt-BR, com versão curta (badge) e longa (form/dropdown)
 *
 * Estado atual: Fase 0 (preparação) — só as constantes "guarda-chuva"
 * dos shelters e feature flags vazias. Cada fase subsequente adiciona
 * seus próprios enums aqui.
 */

// NOTE: FEATURE_FLAG é re-exportado por featureFlags.js diretamente.
// Evitamos importar FEATURE_FLAG de featureFlags.js aqui para quebrar o
// ciclo: featureFlags.js importa SHELTER_FEATURE_FLAG daqui.

/**
 * Feature flags do Sistema de Gestão do Abrigo.
 *
 * Adicionadas em Fase 0 (preparação), todas default OFF. Cada fase do
 * roadmap liga a sua flag correspondente e adiciona a UI / services /
 * Firestore rules / testes. Ver `docs/SHELTER_MGMT_ROADMAP.md` para o
 * mapeamento flag ↔ fase.
 */
export const SHELTER_FEATURE_FLAG = Object.freeze({
  // UX — Onboarding wizard 5 passos do abrigo (TASK-309)
  SHELTER_ONBOARDING_WIZARD: 'shelter_onboarding_wizard',
  // UX — Scoring de compatibilidade nas applications (TASK-310)
  SHELTER_APPLICATION_SCORING: 'shelter_application_scoring',
  // Fase 0 — Preparação (renomeação + skeleton + docs)
  SHELTER_FOUNDATION: 'shelter_foundation',
  // Fase 1 — Cadastro Único do Animal
  SHELTER_ANIMAL_UNIFIED_PROFILE: 'shelter_animal_unified_profile',
  // Fase 2 — Linha do Tempo do Animal
  SHELTER_PET_TIMELINE: 'shelter_pet_timeline',
  // Fase 3 — Adoção (workflow completo)
  SHELTER_ADOPTION_WORKFLOW: 'shelter_adoption_workflow',
  // Fase 4 — Cadastro expandido de Adotante
  SHELTER_ADOPTER_FULL_PROFILE: 'shelter_adopter_full_profile',
  // Fase 5 — Acompanhamento Pós-Adoção
  SHELTER_POST_ADOPTION_FOLLOWUP: 'shelter_post_adoption_followup',
  // UI devolução + pausa pós-adoção (TASK-308)
  SHELTER_POST_ADOPTION_RETURN: 'shelter_post_adoption_return',
  // Fase 6 — Lares Temporários
  SHELTER_FOSTER: 'shelter_foster',
  // Fase 6 — Histórico público do LT (vitrine + histórico de pets)
  SHELTER_FOSTER_PUBLIC_HISTORY_V1: 'shelter_foster_public_history_v1',
  // Fase 7 — Gestão de Saúde
  SHELTER_HEALTH_RECORDS: 'shelter_health_records',
  // Fase 8 — Gestão de Medicamentos
  SHELTER_MEDICATION: 'shelter_medication',
  // Fase 9 — Galeria de Fotos
  SHELTER_GALLERY: 'shelter_gallery',
  // Fase 10 — Vitrines
  SHELTER_EXHIBITIONS: 'shelter_exhibitions',
  // Fase 11 — Escalas + Confirmação de Presença (Vitrines)
  SHELTER_EXHIBITION_RSVPS: 'shelter_exhibition_rsvps',
  // Fase 11 (no projeto) — Vitrines / Eventos (workflow completo:
  // vitrines + shifts + post_event_log). Convive com
  // `shelter_exhibitions` e `shelter_exhibition_rsvps` sem colisão de
  // string. Liga a UI/service deste PR. (Fase 11 entrega os 3 numa só.)
  SHELTER_EXHIBITION_WORKFLOW_V1: 'shelter_exhibition_workflow_v1',
  // Fase 12 — Gestão de Voluntários (placeholder guarda-chuva da fase)
  SHELTER_VOLUNTEERS: 'shelter_volunteers',
  // Fase 13 (no projeto) — Gestão de Voluntários v1 (perfil + roster + participation)
  // Convive com `shelter_volunteers` (placeholder guarda-chuva) sem colisão
  // de string. Liga a UI/service deste PR.
  SHELTER_VOLUNTEER_PROFILE_V1: 'shelter_volunteer_profile_v1',
  // Fase 13 — Dashboard do Abrigo
  SHELTER_DASHBOARD: 'shelter_dashboard',
  // Fase 14 — Kanban de Tarefas
  SHELTER_KANBAN: 'shelter_kanban',
  // Fase 15 — Relatórios
  SHELTER_REPORTS: 'shelter_reports',
  // Fase 16 — Indicadores (vitrines + voluntários)
  SHELTER_INDICATORS: 'shelter_indicators',
  // Fase 17 — Busca Inteligente
  SHELTER_SMART_SEARCH: 'shelter_smart_search',
  // Fase 18 — Termos e Políticas completos (guarda-chuva)
  SHELTER_LEGAL_TERMS: 'shelter_legal_terms',
  // Fase 19 (no projeto) — Termos e Políticas Legais v1
  // Convive com `shelter_legal_terms` (placeholder guarda-chuva) sem
  // colisão de string. Liga a UI/service deste PR:
  //  - Termo de Voluntariado v2 (texto integral)
  //  - Termo de Adoção (aceite no submit da application)
  //  - Termo de Adesão (DPA) para o abrigo
  //  - Banner de Cookies (LGPD)
  //  - 5 páginas legais estáticas (/legal/*)
  SHELTER_LEGAL_TERMS_V1: 'shelter_legal_terms_v1',
  // Fase 19 — Segurança Avançada
  SHELTER_SECURITY_HARDENING: 'shelter_security_hardening',
  // Fase 20 — Painel de Saúde da Plataforma
  SHELTER_PLATFORM_HEALTH: 'shelter_platform_health',
  // Fase 21 — Migração Final + Cutover
  SHELTER_CUTOVER: 'shelter_cutover',
  // TASK-292 — Firebase Cloud Messaging: push notifications
  SHELTER_FCM_V1: 'shelter_fcm_v1',
  // TASK-790 — CRUD completo de Chamados de Doação (abrigo)
  SHELTER_DONATIONS: 'shelter_donations',
  // TASK-791 — Prestação de Contas: lançamentos, saldo, exportação pública (LGPD)
  SHELTER_FINANCE: 'shelter_finance',
  // Comprovante, estorno, orçamento, extrato e relatório anual. Default OFF.
  SHELTER_ACCOUNTABILITY_V1: 'shelter_accountability_v1',
  // Rotina diária, manutenção e estoque com validade. Default OFF.
  SHELTER_OPERATIONS_V1: 'shelter_operations_v1',
  // Certidões e licenças com aviso de vencimento. Default OFF.
  SHELTER_CERTIFICATES_V1: 'shelter_certificates_v1',
  // Comunicado do abrigo por público, no sino do app. Default OFF.
  SHELTER_ANNOUNCEMENTS_V1: 'shelter_announcements_v1',
  // Presença de voluntários pelo QR do abrigo. Default OFF.
  SHELTER_QR_CHECKIN_V1: 'shelter_qr_checkin_v1',
  // Padrinhos: contribuição mensal combinada, por PIX direto. Default OFF.
  SHELTER_GODPARENTS_V1: 'shelter_godparents_v1',
  // BUG-15 fix (2026-07-20): Dashboard pessoal do admin do abrigo
  // (rota /abrigos/:clubId/admin/dashboard). Lê tasks kanban (collectionGroup
  // kanban_cards), applications (adoption_workflow), pets cadastrados e
  // devoluções do abrigo. Adicionado em V3-SHELTER_ADMIN.
  SHELTER_ADMIN_DASHBOARD_V1: 'shelter_admin_dashboard_v1',
  // Tabelas operacionais agregadas do abrigo (Operacional): Medicações,
  // Consultas veterinárias, Tratamentos, Vacinas e vermifugação, Cuidados,
  // Adoções e Devoluções — cada uma com tabela (passado + agendados),
  // filtros, ordenação, agendamento e alertas de proximidade. Agrega as
  // subcoleções de cada pet do abrigo (pets/{petId}/...). Substitui as
  // abas legadas "Prontuário" e "Timeline" quando ligada.
  SHELTER_PET_OPS_TABLES_V1: 'shelter_pet_ops_tables_v1',
  // Loja do Abrigo v1 — marketplace próprio de cada abrigo. Habilita a aba
  // principal "Loja" no painel admin (produtos, estoque, custos/lucros,
  // fornecedores, entrega/frete, fotos e vídeos, pedidos, perguntas e
  // avaliações) e a vitrine pública na página do abrigo (quando o abrigo
  // liga a loja + visibilidade pública nas configurações da loja). Cada
  // abrigo pode ter (ou não) a sua loja. Default OFF. Ver
  // `src/modules/shelter/domain/store/products.js`.
  SHELTER_STORE_V1: 'shelter_store_v1',
  // ROADMAP V2 · Fase 0 — Notificações acionáveis. Permite aceitar/recusar
  // um convite (membro, e futuramente voluntário/lar) direto no sino de
  // notificações, sem sair da tela. Os campos de ação já são gravados nas
  // notificações (aditivos/retrocompatíveis); esta flag apenas LIGA os botões
  // inline na UI. Default OFF. Fundação das Fases 1–3 (Pessoas). Ver
  // docs/ROADMAP_SHELTER_ADMIN_V2.md.
  SHELTER_ACTIONABLE_NOTIFICATIONS_V1: 'shelter_actionable_notifications_v1',
  // ROADMAP V2 · Fase 1 — Pessoas · Equipe. Substitui a aba "Equipe" por uma
  // versão enriquecida: conceito de membro permanente com atribuição, convite
  // por notificação (aceitar/recusar inline via Fase 0), blocos de permissão
  // por escopo explícitos (rótulos + descrições + agrupamento), tabela rica
  // (nível/telefone/e-mail/endereço) e status/link de documentos e termos do
  // abrigo. Com a flag OFF, a aba Equipe atual é renderizada sem alteração.
  // Default OFF. Depende da Fase 0. Ver docs/ROADMAP_SHELTER_ADMIN_V2.md.
  SHELTER_TEAM_V2: 'shelter_team_v2',
  // ROADMAP V2 · Fase 2 — Pessoas · Voluntários. Enriquece a aba "Voluntários":
  // deixa explícito que voluntário é um "membro" TRANSITÓRIO (não permanente),
  // que pode ser PROMOVIDO a membro por quem tem atribuição; adiciona convite/
  // promoção por notificação (aceitar/recusar inline via Fase 0), tabela rica
  // (atividades a que se dispõe, "disponível hoje", período, contato/endereço),
  // referência dos blocos de permissão concedíveis e status/link do termo de
  // voluntariado. Com a flag OFF, a rostagem de voluntários atual é renderizada
  // sem alteração. Default OFF. Depende das Fases 0 e 1. Ver
  // docs/ROADMAP_SHELTER_ADMIN_V2.md.
  SHELTER_VOLUNTEERS_V2: 'shelter_volunteers_v2',
  // ROADMAP V2 · Fase 3 — Pessoas · Lares Temporários. Enriquece a aba "Lares":
  // deixa explícito que o lar temporário é uma ESPÉCIE de voluntário (membro
  // transitório) que fica em uma LISTA PRÓPRIA à disposição para acolher pets;
  // adiciona disponibilidade (datas, quantidade e tipos de pets), vínculo/
  // promoção por notificação (aceitar/recusar inline via Fase 0), tabela rica
  // (disponível hoje, período, capacidade, tipos de pet, contato/endereço),
  // referência dos blocos de permissão concedíveis e status/link do termo de
  // lar temporário. Com a flag OFF, a lista de placements atual é renderizada
  // sem alteração. Default OFF. Depende das Fases 0 e 2. Ver
  // docs/ROADMAP_SHELTER_ADMIN_V2.md.
  SHELTER_FOSTER_V2: 'shelter_foster_v2',
  // ROADMAP V2 · Fase 4 — Engajamento · Mural. Enriquece a aba "Mural" do
  // painel do abrigo com um composer avançado (agendamento, rascunho, tags e
  // menções), gestão (fixar, arquivar, buscar/filtrar/ordenar), moderação das
  // interações do público (ocultar/reexibir comentários) e um painel de
  // analytics (alcance, curtidas, comentários por post). Adiciona também uma
  // view pública do mural na página do abrigo (`/abrigos/:shelterId`). Usa
  // campos ADITIVOS em `club_posts` (`status`, `scheduled_for`, `pinned`,
  // `tags`, `mentions`, `moderation`). Com a flag OFF, o mural atual
  // (ClubFeedTab) é renderizado sem qualquer alteração. Default OFF. Ver
  // docs/ROADMAP_SHELTER_ADMIN_V2.md.
  SHELTER_MURAL_V2: 'shelter_mural_v2',
  // ROADMAP V2 · Fase 5 — Engajamento · Vitrines. Transforma a Vitrine num
  // GERENCIADOR INTEGRAL DE EVENTO: planejamento (checklist, local/venue,
  // estrutura física, orçamento), logística (transporte, alimentação, água,
  // energia, internet — itens, responsáveis e custos), mutirão de saúde
  // (vacinas/cirurgias/consultas por pet, agenda e status) e fila de
  // tratativas de adoção/doação (funil com etapas e reuniões com adotantes).
  // Torna a lista de vitrines FUNCIONAL no painel (selecionar → detalhes +
  // gestão do evento), reutilizando ExhibitionsList/ExhibitionDetails. Usa um
  // campo ADITIVO `ops` no MESMO doc `clubs/{clubId}/exhibitions/{id}` (sem
  // subcoleção nova, sem mudança em firestore.rules — a regra de update não
  // tem hasOnly()). Com a flag OFF, a lista atual de vitrines é renderizada
  // sem qualquer alteração. Default OFF. Ver docs/ROADMAP_SHELTER_ADMIN_V2.md.
  SHELTER_EXHIBITION_OPS_V1: 'shelter_exhibition_ops_v1',

  // Fase 6 — Documentos do abrigo. Central de documentos (nova sub-aba em
  // Configurações) que unifica formulários, termos e contratos do abrigo com
  // status/versão/vínculos; editor interno (construtor de formulário de adoção
  // in-app + editor de termos/contratos em Markdown) com versionamento
  // append-only e `content_hash` (imutabilidade de termos aceitos); vínculos ao
  // catálogo legal versionado da plataforma (`LEGAL_PAGES`) e aos fluxos
  // (adoção/voluntário/lar/membro); analytics de aceite derivadas dos dados já
  // legíveis pelo abrigo (contratos, entrevistas, adoption_workflow). Usa um
  // campo ADITIVO `documents` no MESMO doc `clubs/{clubId}` (sem subcoleção
  // nova, sem mudança em firestore.rules — a regra de update do clube não tem
  // hasOnly() e exige owner/admin, auto-gating a escrita). Sanitização: sem
  // HTML cru (Markdown + skipHtml na renderização, strip de tags na escrita).
  // Com a flag OFF, nada é lido/escrito e o painel atual permanece inalterado.
  // Default OFF. Ver docs/ROADMAP_SHELTER_ADMIN_V2.md.
  SHELTER_DOCUMENTS_V1: 'shelter_documents_v1',

  // Fase 7 — Loja do abrigo v2. Aprimora a Loja v1 de forma ADITIVA, sem
  // quebrar nada: (admin) painel de analytics de vendas (receita realizada vs.
  // pipeline, ticket médio, mais vendidos, conversão), controles de
  // fulfillment (transportadora/código de rastreio/URL) nos pedidos e editor
  // de variações do produto (tamanho/cor com preço/estoque próprios);
  // (público) CARRINHO multi-abrigo (localStorage), CHECKOUT que registra um
  // pedido por abrigo reutilizando `createOrder` e ACOMPANHAMENTO de pedido em
  // `/meus-pedidos` (o comprador lê os próprios pedidos — regra já existente).
  // Pagamentos seguem OFF-PLATFORM, agora com um ponto de extensão para
  // processadores externos. Campos novos (`variants` no produto, `fulfillment`
  // no pedido) são opcionais/aditivos; buyer-scoped queries usam índice de
  // campo único (auto). Sem subcoleção nova e SEM mudança em firestore.rules.
  // Depende de SHELTER_STORE_V1. Com a flag OFF, a loja atual permanece
  // inalterada (compra unitária, sem carrinho). Default OFF. Ver
  // docs/ROADMAP_SHELTER_ADMIN_V2.md.
  SHELTER_STORE_V2: 'shelter_store_v2',
  // TASK-306 — Painel pessoal do Lar Temporário (rota
  // /lares-temporarios/dashboard): pets sob guarda agora, próximos fins de
  // placement (7d) e histórico de adoções via LT, com ações markAsReturned e
  // endFosterPlacement. Com a flag OFF, a rota mostra o placeholder "em
  // rollout gradual". Default OFF.
  SHELTER_FOSTER_DASHBOARD_V1: 'shelter_foster_dashboard_v1',
  // TASK-339 — Dashboard unificado do Adotante (rota /meu-painel): adoções
  // concluídas e em andamento, pets favoritos, % de perfil completo, próximas
  // milestones de pós-adoção e notificações não lidas. Com a flag OFF, a rota
  // mostra o placeholder "Painel do adotante em breve". Default OFF.
  SHELTER_ADOPTER_DASHBOARD_V1: 'shelter_adopter_dashboard_v1',
});

/**
 * Labels das flags para o painel `/admin/flags`.
 * Usado pelo `featureFlags.js` (FEATURE_FLAG_META) — centralizado aqui
 * pra evitar drift entre o doc e o código.
 */
export const SHELTER_FEATURE_FLAG_META = Object.freeze({
  [SHELTER_FEATURE_FLAG.SHELTER_FOUNDATION]: {
    label: 'Abrigos · fundação',
    description:
      'Renomeia "Organizações" para "Abrigos" e prepara o módulo shelter/. '
      + 'Habilita a estrutura-base para as próximas 21 fases do Sistema de '
      + 'Gestão do Abrigo. Sem isso, as outras flags SHELTER_* não têm '
      + 'onde rodar.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ANIMAL_UNIFIED_PROFILE]: {
    label: 'Abrigos · cadastro único do animal',
    description:
      'Adiciona campos profissionais ao doc pet (nome no resgate, data, '
      + 'responsável, local, microchip, Asilomar, tipo de intake, etc.). '
      + 'Habilita nova aba "Cadastro" no PetDetail.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_PET_TIMELINE]: {
    label: 'Abrigos · linha do tempo do animal',
    description:
      'Histórico cronológico completo de cada animal (resgate, intake, '
      + 'vacinas, adoções, devoluções, etc.). Auto-preenchido pelas '
      + 'features do abrigo.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_APPLICATION_SCORING]: {
    label: 'Abrigos · scoring de compatibilidade nas applications',
    description:
      'Exibe score de compatibilidade adotante×pet nas ApplicationsList. '
      + 'Baseado em critérios configuráveis (porte, espécie, experiência, '
      + 'moradia). Score é calculado client-side no componente e salvo no '
      + 'doc application em background. Sem efeito se a application não '
      + 'tiver answers preenchidos.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ADOPTION_WORKFLOW]: {
    label: 'Abrigos · workflow de adoção',
    description:
      'Pipeline formal de adoção: aplicação → review → entrevista → '
      + 'home check → aprovação → trial → finalização. Com devolução '
      + 'rastreável. Substitui adoption_interests (convive via alias).',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ADOPTER_FULL_PROFILE]: {
    label: 'Abrigos · perfil completo do adotante',
    description:
      'Adiciona CPF, RG, Instagram, questionário, avaliação, observações '
      + 'ao perfil do adotante. Obrigatório para chat/adoção. Integração '
      + 'com Google Forms via webhook.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_POST_ADOPTION_FOLLOWUP]: {
    label: 'Abrigos · acompanhamento pós-adoção',
    description:
      'Tarefas automáticas em 3 sem, 3 meses, 1, 2 e 3 anos após cada '
      + 'adoção. Dashboard mostra pendentes. Notificações ao responsável.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_POST_ADOPTION_RETURN]: {
    label: 'Abrigos · UI devolução + pausa pós-adoção',
    description:
      'Dialog para adotante devolver animal ou pausar acompanhamento. '
      + 'Lista de devolvidos no dashboard do abrigo com timeline.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_FOSTER]: {
    label: 'Abrigos · lares temporários',
    description:
      'Cadastro de LTs com histórico de animais. Indicador de adoção '
      + 'direta pelo LT sem passar pelo workflow completo.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_FOSTER_PUBLIC_HISTORY_V1]: {
    label: 'Abrigos · histórico público do LT',
    description:
      'Página pública /lares-temporarios/:uid/historico com pets que '
      + 'passaram pelo LT (consent_to_show_history=true). '
      + 'Exibe foto + nome + status final de cada pet.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_HEALTH_RECORDS]: {
    label: 'Abrigos · prontuário de saúde',
    description:
      'Registros médicos por animal: consultas, cirurgias, internações, '
      + 'exames, vacinas, vermifugos, antipulgas, tratamentos. '
      + 'Vinculado a eventos da timeline.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_MEDICATION]: {
    label: 'Abrigos · controle de medicamentos',
    description:
      'Prescrição individual com doses administradas (cada dose tem '
      + 'check). Notificações 30min antes. Dashboard mostra pendentes.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_GALLERY]: {
    label: 'Abrigos · galeria de fotos',
    description:
      'Galeria categorizada por fase (resgate, perfil, saúde, LT, '
      + 'adoção, pós-adoção, vitrines, outros). Soft delete com lixeira '
      + 'e restauração pelo owner/admin.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_EXHIBITIONS]: {
    label: 'Abrigos · vitrines e eventos',
    description:
      'Eventos de exposição onde abrigos levam animais. Coalizão entre '
      + 'múltiplos abrigos + pets externos. Registro do destino de cada '
      + 'animal pós-evento.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_EXHIBITION_RSVPS]: {
    label: 'Abrigos · escalas e RSVP de vitrines',
    description:
      'Convocação de voluntários por evento (sim/não/talvez). '
      + 'Disponibilidade, observações, escalas por turno.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_EXHIBITION_WORKFLOW_V1]: {
    label: 'Abrigos · vitrines e eventos (workflow completo)',
    description:
      'Workflow completo de vitrines / eventos da Fase 11: cadastro '
      + 'da vitrine (título, local, janela), coalizão entre abrigos '
      + '(co-organizadores + pets externos), escalas de trabalho por '
      + 'turno/role, e log do destino de cada animal pós-evento '
      + '(voltou/adotado/transferido/óbito). State machine com '
      + 'scheduled → active → completed e cancel como estado terminal. '
      + 'Habilita a UI no painel do abrigo.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEERS]: {
    label: 'Abrigos · gestão de voluntários (guarda-chuva)',
    description:
      'Placeholder guarda-chuva da fase de voluntários. NÃO liga a '
      + 'nada por si só. Use `shelter_volunteer_profile_v1` (ou a flag '
      + 'específica do sub-PR) para ligar a UI/service de cada '
      + 'incremento desta fase.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEER_PROFILE_V1]: {
    label: 'Abrigos · voluntários v1 (perfil + roster + participation)',
    description:
      'Liga a Gestão de Voluntários v1: perfil global do voluntário '
      + '(skills, availability, radius, transporte) em '
      + '`users/{uid}/volunteer_profile/main`; rostagem per-shelter em '
      + '`clubs/{clubId}/volunteers/{uid}` com background check '
      + 'per-shelter; e participations (turnos em eventos) em '
      + '`clubs/{clubId}/volunteer_participations/{id}` com '
      + 'check-in/out. Inclui aceite do termo de voluntariado (LGPD, '
      + 'snapshot versionado). `exhibition_id` na participation é FK '
      + 'opcional para a Fase 11 (vitrines).',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ONBOARDING_WIZARD]: {
    label: 'Abrigos · onboarding wizard 5 passos',
    description:
      'Wizard de onboarding do abrigo (5 passos: logo+capa, endereço, '
      + 'equipe, termos DPA, primeiro pet). Salva progresso em '
      + 'clubs/{clubId}/onboarding_progress. Ativado após DPA em '
      + 'CreateClub.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_DASHBOARD]: {
    label: 'Abrigos · dashboard em tempo real',
    description:
      'Tela inicial do painel do abrigo com cards clicáveis: cães/gatos '
      + 'no abrigo, em LT, resgates/adoções do mês, castrações '
      + 'pendentes, medicações, pós-adoção, processos. Métricas '
      + 'customizáveis.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_KANBAN]: {
    label: 'Abrigos · kanban de tarefas',
    description:
      'Painel kanban com colunas customizáveis, drag-and-drop, '
      + 'atribuição por membro/voluntário. Tipos: medicação, castração, '
      + 'vacina, contato pós-adoção, processo, outros. Log de cada '
      + 'movimentação.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_REPORTS]: {
    label: 'Abrigos · relatórios',
    description:
      'Relatórios automáticos com gráficos: resgates/adoções por '
      + 'mês/ano, comparativos, saldo mensal, devoluções, tempo médio '
      + 'até adoção, castrados/não. Export CSV/PDF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_INDICATORS]: {
    label: 'Abrigos · indicadores de vitrines e voluntários',
    description:
      'Taxa de adoção por evento, número de participantes, '
      + 'transportes, frequência de voluntários, horas totais.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_SMART_SEARCH]: {
    label: 'Abrigos · busca inteligente',
    description:
      'Busca global multi-filtro em todas as entidades (animais, '
      + 'adotantes, abrigos, lares temporários, vitrines). Filtros '
      + 'combinados, por período, por responsável, por LT. CommandPalette '
      + 'Cmd+K. Backend Meilisearch self-hosted.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_LEGAL_TERMS]: {
    label: 'Abrigos · termos e políticas completos (guarda-chuva)',
    description:
      'Placeholder guarda-chuva da fase de termos e políticas. NÃO liga '
      + 'a nada por si só. Use `shelter_legal_terms_v1` (ou a flag '
      + 'específica do sub-PR) para ligar a UI/service de cada '
      + 'incremento desta fase.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_LEGAL_TERMS_V1]: {
    label: 'Abrigos · termos e políticas legais v1',
    description:
      'Liga a entrega da Fase 19 (Legal Terms v1): termo de voluntariado '
      + 'integral v2 com LGPD e Lei 14.063/2020; termo de adoção com '
      + 'aceite + signature_text no submit da application; termo de '
      + 'adesão (DPA, operadora=Viralata / controlador=Abrigo) aceito '
      + 'no cadastro do abrigo e gravado em '
      + '`clubs/{clubId}/onboarding/terms_accepted`; banner de cookies '
      + 'com persistência em localStorage (consent_version=2026-07-10); '
      + '5 páginas legais estáticas em /legal/* (termos-de-uso, '
      + 'politica-de-privacidade, avisos-legais, codigo-de-conduta, '
      + 'legislacao-animal). Todos os aceites registram '
      + '`terms_accepted_at` + `terms_version` para auditoria LGPD.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_SECURITY_HARDENING]: {
    label: 'Abrigos · segurança avançada',
    description:
      'Firebase App Check, rate limiting, regras reforçadas, alertas '
      + 'de segurança no admin panel, audit log expandido.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_PLATFORM_HEALTH]: {
    label: 'Abrigos · saúde da plataforma',
    description:
      'Dashboard admin master: saúde, custos Firebase, capacidade, '
      + 'movimentação, gerenciamento de admins, alertas.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_CUTOVER]: {
    label: 'Abrigos · cutover final',
    description:
      'Migração final: clubs → shelters, remoção de feature flags, '
      + 'validação completa em produção. Liga só no final, depois de '
      + 'todas as outras fases validadas.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_FCM_V1]: {
    label: 'Abrigos · push notifications (FCM v1)',
    description:
      'Firebase Cloud Messaging: service worker registra FCM token em '
      + '`users/{uid}.fcm_tokens[]`; Cloud Function sendPushNotification '
      + 'onCall com type + link. Triggers: onCreate adoption_workflow '
      + '(→ abrigo), onUpdate adoption_workflow.status (→ adotante), '
      + 'onCreate kanban_tasks (→ assignee). Permissão pedida após 1ª '
      + 'ação relevante (não no signup). Respeita opt-out via token '
      + 'removal. LGPD Art.7 VI — consentimento legítimo.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_DONATIONS]: {
    label: 'Abrigos · chamados de doação (campanhas)',
    description:
      'CRUD completo de campanhas de doação no painel do abrigo: '
      + 'criar/editar/listar/deletar campanha com itens '
      + '(ração/veterinário/medicamento), meta de valor, prazo, '
      + 'status, e comprovantes. Coleção '
      + '`clubs/{clubId}/shelter_donations` + '
      + '`clubs/{clubId}/shelter_donation_receipts`.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_FINANCE]: {
    label: 'Abrigos · prestação de contas',
    description:
      'Lançamentos de entrada/saída do abrigo, saldo agregado por '
      + 'período, gráfico de evolução temporal e exportação CSV '
      + 'pública (LGPD Art. 18 V — transparência financeira). '
      + 'Coleção `clubs/{clubId}/shelter_ledger`.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ACCOUNTABILITY_V1]: {
    label: 'Abrigos · prestação de contas completa',
    description:
      'Acrescenta à prestação de contas: comprovante por lançamento (privado), '
      + 'estorno no lugar da exclusão, orçamento anual, importação de extrato '
      + 'OFX/CSV e relatório anual fechado com parecer. Requer '
      + 'SHELTER_FINANCE. Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_CERTIFICATES_V1]: {
    label: 'Abrigos · certidões e licenças',
    description:
      'Aba em Configurações com certidões, licenças e mandato da diretoria, '
      + 'arquivo privado, histórico e aviso na Visão Geral 30 dias antes de '
      + 'vencer. Só para quem cuida do financeiro. Requer SHELTER_FOUNDATION. '
      + 'Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ANNOUNCEMENTS_V1]: {
    label: 'Abrigos · comunicados por público',
    description:
      'Aba em Engajamento para a administração do abrigo avisar membros, '
      + 'voluntários, lares temporários, adotantes ou padrinhos pelo sino do app. '
      + 'Não envia e-mail nem push. Requer SHELTER_FOUNDATION. Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_QR_CHECKIN_V1]: {
    label: 'Abrigos · presença por QR',
    description:
      'Cartaz com QR em Voluntários > Participações; o voluntário registra a '
      + 'chegada e a saída pelo celular, inclusive em visita sem escala. Requer '
      + 'SHELTER_VOLUNTEER_PROFILE_V1. Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_GODPARENTS_V1]: {
    label: 'Abrigos · padrinhos mensais',
    description:
      'Aba em Financeiro com quem contribui todo mês, confirmação que já lança '
      + 'a receita e lembrete; convite na aba Doações da página pública. O PIX '
      + 'vai direto para o abrigo, sem cobrança automática. Requer '
      + 'SHELTER_FOUNDATION. Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_OPERATIONS_V1]: {
    label: 'Abrigos · rotina e estoque',
    description:
      'Aba no painel do abrigo com rotinas do dia (quem fez e quando), ordens '
      + 'de manutenção com local interditado, estoque com validade por lote e '
      + 'patrimônio com empréstimo a lares. '
      + 'Requer SHELTER_FOUNDATION. Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ADMIN_DASHBOARD_V1]: {
    label: 'Abrigos · dashboard pessoal do admin',
    description:
      'Dashboard pessoal do admin do abrigo (rota '
      + '/abrigos/:clubId/admin/dashboard). Mostra minhas tasks kanban '
      + '(collectionGroup kanban_cards onde estou em assignees), '
      + 'applications recentes (adoption_workflow), pets cadastrados '
      + 'por mim e devoluções no abrigo. V3 do ShelterAdminDashboard.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_PET_OPS_TABLES_V1]: {
    label: 'Abrigos · tabelas operacionais',
    description:
      'Substitui as abas "Prontuário" e "Timeline" (Operacional) por 7 '
      + 'tabelas agregadas do abrigo: Medicações, Consultas veterinárias, '
      + 'Tratamentos, Vacinas e vermifugação, Cuidados, Adoções e Devoluções. '
      + 'Cada tabela agrega as subcoleções de cada pet do abrigo '
      + '(pets/{petId}/...), com passado + agendados, filtros, ordenação, '
      + 'agendamento no modal de registro e alertas de proximidade. '
      + 'Default OFF — com a flag desligada o painel mantém as abas legadas.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_STORE_V1]: {
    label: 'Abrigos · Loja do Abrigo (marketplace próprio)',
    description:
      'Habilita a aba principal "Loja" no painel do abrigo: cadastro de '
      + 'produtos com todas as informações (fornecedores, custos, lucro, '
      + 'estoque, prazo/forma de entrega, frete, descrição, material, fotos '
      + 'e vídeos), gestão de pedidos, perguntas e avaliações. Cada abrigo '
      + 'liga (ou não) a sua loja e a visibilidade pública nas Configurações '
      + 'da loja; quando pública, a vitrine aparece na página do abrigo para '
      + 'os demais usuários comprarem, perguntarem e avaliarem — sem nenhum '
      + 'controle administrativo. Coleções: `clubs/{clubId}/store_settings`, '
      + '`store_products` (+`reviews`/`questions`) e `store_orders`. '
      + 'Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ACTIONABLE_NOTIFICATIONS_V1]: {
    label: 'Abrigos · notificações acionáveis (aceitar/recusar convite)',
    description:
      'Liga os botões "Aceitar" e "Recusar" direto no sino de notificações '
      + 'para convites (membro da equipe agora; voluntário e lar temporário '
      + 'nas próximas fases). Sem sair da tela, o usuário responde ao convite '
      + 'e o estado (pendente/aceito/recusado) fica registrado na própria '
      + 'notificação. Os campos de ação são gravados de forma aditiva e '
      + 'retrocompatível; com a flag OFF o comportamento é idêntico ao atual '
      + '(a notificação apenas leva ao link). Fundação das fases de Pessoas '
      + '(Equipe/Voluntários/Lares). Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_TEAM_V2]: {
    label: 'Abrigos · Equipe v2 (membros, permissões e documentos)',
    description:
      'Enriquece a aba "Equipe" do painel do abrigo: deixa explícito que a '
      + 'equipe é formada por MEMBROS permanentes (com ao menos uma atribuição, '
      + 'e decisão/administração opcional), distintos de voluntários e lares '
      + '(transitórios). Adiciona convite por notificação com aceitar/recusar '
      + 'inline (usa a Fase 0), blocos de permissão por escopo com rótulos e '
      + 'descrições, uma tabela rica de membros (nível de acesso, telefone, '
      + 'e-mail, endereço) e o status/vínculo dos documentos e termos do abrigo. '
      + 'Com a flag OFF, a aba Equipe atual é mantida sem qualquer alteração. '
      + 'Depende da Fase 0. Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEERS_V2]: {
    label: 'Abrigos · Voluntários v2 (transitório, promoção e disponibilidade)',
    description:
      'Enriquece a aba "Voluntários" do painel do abrigo: deixa explícito que o '
      + 'voluntário é um "membro" TRANSITÓRIO (não permanente), que faz parte da '
      + 'equipe de modo temporário e pode ser PROMOVIDO a membro permanente por '
      + 'quem tem atribuição. Adiciona promoção/convite por notificação com '
      + 'aceitar/recusar inline (usa a Fase 0), uma tabela rica (atividades a que '
      + 'o voluntário se dispõe, "disponível hoje", período de disponibilidade, '
      + 'telefone, e-mail, endereço), a referência dos blocos de permissão que '
      + 'podem ser concedidos e o status/vínculo do termo de voluntariado. Com a '
      + 'flag OFF, a rostagem de voluntários atual é mantida sem qualquer '
      + 'alteração. Depende das Fases 0 e 1. Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_FOSTER_V2]: {
    label: 'Abrigos · Lares Temporários v2 (lista própria, disponibilidade e documentos)',
    description:
      'Enriquece a aba "Lares" do painel do abrigo: deixa explícito que o lar '
      + 'temporário é uma ESPÉCIE de voluntário (membro transitório) que fica em '
      + 'uma LISTA PRÓPRIA à disposição dos membros com atribuição para acolher '
      + 'pets. Adiciona disponibilidade (datas à disposição, quantidade e tipos '
      + 'de pets aceitos), vínculo/promoção por notificação com aceitar/recusar '
      + 'inline (usa a Fase 0), uma tabela rica (disponível hoje, período de '
      + 'disponibilidade, capacidade, tipos de pet, telefone, e-mail, endereço), '
      + 'a referência dos blocos de permissão que podem ser concedidos e o '
      + 'status/vínculo do termo de lar temporário. Mantém a gestão de placements '
      + '(propor/aceitar/prorrogar/finalizar) intacta. Com a flag OFF, a lista de '
      + 'lares atual é mantida sem qualquer alteração. Depende das Fases 0 e 2. '
      + 'Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_MURAL_V2]: {
    label: 'Abrigos · Mural v2 (composer avançado, moderação, analytics, view pública)',
    description:
      'Enriquece a aba "Mural" do painel do abrigo: composer avançado com '
      + 'agendamento de publicação, rascunhos, categorias/tags e menções a '
      + 'membros; gestão com fixar/destacar, arquivar e busca/filtro/ordenação; '
      + 'moderação das interações do público (ocultar/reexibir comentários); e '
      + 'um painel de analytics (alcance, curtidas e comentários por post). '
      + 'Adiciona uma view pública do mural na página do abrigo. Usa campos '
      + 'ADITIVOS em `club_posts` (status, scheduled_for, pinned, tags, mentions, '
      + 'moderation). Com a flag OFF, o mural atual é renderizado sem qualquer '
      + 'alteração. Depende da Fase 0. Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_EXHIBITION_OPS_V1]: {
    label: 'Abrigos · Vitrines v1 (gerenciador integral de evento)',
    description:
      'Transforma a Vitrine num gerenciador integral de evento no painel do '
      + 'abrigo: torna a lista funcional (selecionar → detalhes) e adiciona '
      + 'planejamento (checklist, local/venue, estrutura física, orçamento), '
      + 'logística (transporte, alimentação, água, energia, internet — itens, '
      + 'responsáveis e custos), mutirão de saúde (vacinas/cirurgias/consultas '
      + 'por pet, com agenda e status) e fila de tratativas de adoção/doação '
      + '(funil com etapas e reuniões com adotantes). Reaproveita a escala de '
      + 'voluntários (shifts) e o log pós-evento existentes. Usa um campo '
      + 'ADITIVO `ops` no MESMO doc `clubs/{clubId}/exhibitions/{id}` (sem '
      + 'subcoleção nova e sem mudança nas firestore.rules). Com a flag OFF, a '
      + 'lista de vitrines atual é mantida sem qualquer alteração. Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_DOCUMENTS_V1]: {
    label: 'Abrigos · Documentos v1 (central + editor + versionamento + analytics de aceite)',
    description:
      'Adiciona uma central de documentos (sub-aba em Configurações) que unifica '
      + 'formulários, termos e contratos do abrigo com status, versão e vínculos; '
      + 'editor interno com construtor de formulário de adoção in-app e editor de '
      + 'termos/contratos em Markdown, com versionamento append-only e content_hash '
      + '(imutabilidade de termos aceitos, LGPD/Lei 14.063/2020); vínculos ao '
      + 'catálogo legal versionado da plataforma e aos fluxos (adoção, voluntário, '
      + 'lar temporário, membro); e analytics de aceite derivadas dos dados já '
      + 'legíveis pelo abrigo (contratos, entrevistas, adoção). Usa um campo '
      + 'ADITIVO `documents` no MESMO doc `clubs/{clubId}` (sem subcoleção nova e '
      + 'sem mudança nas firestore.rules). Sanitização sem HTML cru (Markdown + '
      + 'skipHtml). Com a flag OFF, o painel atual permanece inalterado. Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_STORE_V2]: {
    label: 'Abrigos · Loja v2 (carrinho, checkout, pedidos, fulfillment, analytics)',
    description:
      'Aprimora a Loja do Abrigo de forma aditiva (depende de SHELTER_STORE_V1). '
      + 'Público: carrinho multi-abrigo, checkout que registra um pedido por '
      + 'abrigo e acompanhamento de pedido em /meus-pedidos. Admin: painel de '
      + 'analytics de vendas (receita realizada vs. pipeline, ticket médio, mais '
      + 'vendidos, conversão), controles de fulfillment (transportadora/rastreio) '
      + 'nos pedidos e editor de variações do produto (preço/estoque por variação). '
      + 'Pagamentos off-platform com ponto de extensão para processadores externos. '
      + 'Campos novos (`variants`, `fulfillment`) são opcionais/aditivos; sem '
      + 'subcoleção nova e sem mudança nas firestore.rules. Com a flag OFF, a loja '
      + 'atual permanece inalterada (compra unitária). Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_FOSTER_DASHBOARD_V1]: {
    label: 'Abrigos · painel pessoal do Lar Temporário',
    description:
      'Painel pessoal do Lar Temporário (rota /lares-temporarios/dashboard). '
      + 'Mostra os pets sob a minha guarda agora, os próximos fins de placement '
      + '(7 dias) e o histórico de adoções realizadas via LT, com as ações de '
      + 'marcar como devolvido e encerrar o acolhimento (com avaliação e '
      + 'feedback). Com a flag OFF, a rota exibe o aviso "em rollout gradual". '
      + 'Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ADOPTER_DASHBOARD_V1]: {
    label: 'Adotante · dashboard unificado (Meu Painel)',
    description:
      'Dashboard unificado do adotante (rota /meu-painel). Reúne adoções '
      + 'concluídas e em andamento, pets favoritos, percentual de perfil '
      + 'completo, próximas milestones de acompanhamento pós-adoção e '
      + 'notificações não lidas. Com a flag OFF, a rota exibe o aviso "Painel '
      + 'do adotante em breve". Default OFF.',
  },
});

/** Defaults: tudo OFF. O admin liga quando quiser. */
export const DEFAULT_SHELTER_FLAGS = Object.freeze(
  Object.fromEntries(
    Object.values(SHELTER_FEATURE_FLAG).map((k) => [k, false]),
  ),
);

/**
 * Tipo canônico de "Abrigo" (organization) — Fase 0. Os tipos legados
 * em `modules/organizations/domain/constants.js` (CLUB_*, ORG_*) seguem
 * sendo a fonte de verdade durante a cutover. Aqui ficam apenas
 * aliases/atalhos.
 */
export const SHELTER_TYPE = Object.freeze({
  // Aliases para o nome novo (não duplica tipos legados)
//  ABRIGO: 'abrigo',  // (removido TASK-088 — era label, não flag)
});

// FEATURE_FLAG completo vem de @core/featureFlags (sem ciclo aqui).
