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
  // Fase 0 — Preparação (renomeação + skeleton + docs)
  SHELTER_FOUNDATION: 'shelter_foundation',
  // Fase 2 — Linha do Tempo do Animal
  SHELTER_PET_TIMELINE: 'shelter_pet_timeline',
  // Fase 3 — Adoção (workflow completo)
  SHELTER_ADOPTION_WORKFLOW: 'shelter_adoption_workflow',
  // Fase 6 — Lares Temporários
  SHELTER_FOSTER: 'shelter_foster',
  // Fase 7 — Gestão de Saúde
  SHELTER_HEALTH_RECORDS: 'shelter_health_records',
  // Fase 8 — Gestão de Medicamentos
  SHELTER_MEDICATION: 'shelter_medication',
  // Fase 10 — Vitrines
  SHELTER_EXHIBITIONS: 'shelter_exhibitions',
  // Fase 12 — Gestão de Voluntários (placeholder guarda-chuva da fase)
  SHELTER_VOLUNTEERS: 'shelter_volunteers',
  // Fase 13 (no projeto) — Gestão de Voluntários v1 (perfil + roster + participation)
  // Convive com `shelter_volunteers` (placeholder guarda-chuva) sem colisão
  // de string. Liga a UI/service deste PR.
  SHELTER_VOLUNTEER_PROFILE_V1: 'shelter_volunteer_profile_v1',
  // Fase 13 — Dashboard do Abrigo
  SHELTER_DASHBOARD: 'shelter_dashboard',
  // Fase 15 — Relatórios
  SHELTER_REPORTS: 'shelter_reports',
  // Fase 16 — Indicadores (vitrines + voluntários)
  SHELTER_INDICATORS: 'shelter_indicators',
  // Fase 17 — Busca Inteligente
  SHELTER_SMART_SEARCH: 'shelter_smart_search',
  // Fase 19 (no projeto) — Termos e Políticas Legais v1
  //  - Termo de Voluntariado v2 (texto integral)
  //  - Termo de Adoção (aceite no submit da application)
  //  - Termo de Adesão (DPA) para o abrigo
  //  - Banner de Cookies (LGPD)
  //  - 5 páginas legais estáticas (/legal/*)
  SHELTER_LEGAL_TERMS_V1: 'shelter_legal_terms_v1',
  // Fase 19 — Segurança Avançada
  SHELTER_SECURITY_HARDENING: 'shelter_security_hardening',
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
  // Ouvidoria do abrigo, com mensagem anônima e protocolo. Default OFF.
  SHELTER_OMBUD_V1: 'shelter_ombud_v1',
  // Comunicado do abrigo por público, no sino do app. Default OFF.
  SHELTER_ANNOUNCEMENTS_V1: 'shelter_announcements_v1',
  // Presença de voluntários pelo QR do abrigo. Default OFF.
  SHELTER_QR_CHECKIN_V1: 'shelter_qr_checkin_v1',
  // Padrinhos: contribuição mensal combinada, por PIX direto. Default OFF.
  SHELTER_GODPARENTS_V1: 'shelter_godparents_v1',
  // Selo de abrigo verificado pela plataforma. Default OFF.
  SHELTER_VERIFIED_V1: 'shelter_verified_v1',
  // Parceiros e patrocínios com aviso de renovação. Default OFF.
  SHELTER_SPONSORS_V1: 'shelter_sponsors_v1',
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
    label: 'Abrigos: painel do abrigo',
    description: 'A base de tudo que é de abrigo. Desligado, os demais recursos de abrigo somem.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_PET_TIMELINE]: {
    label: 'Abrigos: linha do tempo do pet',
    description: 'Histórico do pet: resgate, vacinas, adoções e devoluções.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ADOPTION_WORKFLOW]: {
    label: 'Abrigos: etapas da adoção',
    description: 'Do pedido à entrega: conversa, visita, aprovação, adaptação e devolução.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_FOSTER]: {
    label: 'Abrigos: lares temporários',
    description: 'Cadastro de quem acolhe e o histórico de pets de cada lar.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_HEALTH_RECORDS]: {
    label: 'Abrigos: prontuário',
    description: 'Consultas, cirurgias, exames, vacinas e tratamentos de cada pet.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_MEDICATION]: {
    label: 'Abrigos: remédios',
    description: 'Doses de cada pet, com o que já foi dado e o que falta.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_EXHIBITIONS]: {
    label: 'Abrigos: vitrines',
    description: 'Eventos de adoção com um ou mais abrigos, e o destino de cada pet.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEERS]: {
    label: 'Abrigos: aba de voluntários',
    description: 'Mostra a aba no painel do abrigo. Depende de Voluntários.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEER_PROFILE_V1]: {
    label: 'Abrigos: voluntários',
    description: 'Perfil, equipe de cada abrigo e turnos com chegada e saída.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_DASHBOARD]: {
    label: 'Abrigos: para resolver hoje',
    description: 'Lista no início do painel do abrigo com o que espera pela equipe: pedidos de adoção, conversas do dia, remédios, tarefas, rotina, estoque, lares temporários, comprovantes e pedidos da loja. Cada linha abre a aba onde se resolve.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_REPORTS]: {
    label: 'Abrigos: relatórios',
    description: 'Resgates, adoções, devoluções e tempo até a adoção, em gráficos e planilha.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_INDICATORS]: {
    label: 'Abrigos: indicadores',
    description: 'Resultado das vitrines e horas de voluntariado.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_SMART_SEARCH]: {
    label: 'Abrigos: busca geral',
    description: 'Uma busca só para pets, pessoas, lares e vitrines do abrigo.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_LEGAL_TERMS_V1]: {
    label: 'Termos e políticas',
    description: 'Páginas legais, aceite dos termos de adoção, voluntariado e abrigo, e o aviso de cookies.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_FCM_V1]: {
    label: 'Avisos no celular',
    description: 'Notificações no aparelho, mesmo com o app fechado, para quem permitir.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_DONATIONS]: {
    label: 'Abrigos: campanhas de doação',
    description: 'Pedidos de ração, remédio ou dinheiro, com meta, prazo e comprovantes.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_FINANCE]: {
    label: 'Abrigos: prestação de contas',
    description: 'Entradas, saídas, saldo e planilha para o público.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ACCOUNTABILITY_V1]: {
    label: 'Abrigos: prestação de contas completa',
    description: 'Acrescenta à prestação de contas: comprovante por lançamento (privado), estorno no lugar da exclusão, orçamento anual, importação de extrato OFX/CSV e relatório anual fechado com parecer. Depende de Prestação de contas.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_CERTIFICATES_V1]: {
    label: 'Abrigos: certidões e licenças',
    description: 'Aba em Configurações com certidões, licenças e mandato da diretoria, arquivo privado, histórico e aviso na Visão Geral 30 dias antes de vencer. Só para quem cuida do financeiro.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_OMBUD_V1]: {
    label: 'Abrigos: ouvidoria anônima',
    description: 'Página pública para reclamação, denúncia, sugestão ou elogio, sem registrar quem enviou, com resposta pelo protocolo; aba em Engajamento para a administração responder.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ANNOUNCEMENTS_V1]: {
    label: 'Abrigos: comunicados por público',
    description: 'Aba em Engajamento para a administração do abrigo avisar membros, voluntários, lares temporários, adotantes ou padrinhos pelo sino do app. Não envia e-mail nem push.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_QR_CHECKIN_V1]: {
    label: 'Abrigos: presença por QR',
    description: 'Cartaz com QR em Voluntários > Participações; o voluntário registra a chegada e a saída pelo celular, inclusive em visita sem escala. Depende de Voluntários.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_GODPARENTS_V1]: {
    label: 'Abrigos: padrinhos mensais',
    description: 'Aba em Financeiro com quem contribui todo mês, confirmação que já lança a receita e lembrete; convite na aba Doações da página pública. O PIX vai direto para o abrigo, sem cobrança automática.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_VERIFIED_V1]: {
    label: 'Abrigos: selo de verificado',
    description: 'O abrigo pede o selo em Configurações › Dados gerais, a administração da plataforma confere em Admin › Abrigos, e o selo aparece na página e no diretório. Sai sozinho se o nome ou o CNPJ mudar.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_SPONSORS_V1]: {
    label: 'Abrigos · parceiros e patrocínios',
    description:
      'Aba em Financeiro com quem apoia o abrigo, o combinado e o prazo, aviso '
      + 'na Visão Geral 30 dias antes de terminar, renovação em um toque e '
      + 'vitrine na página pública. Só para quem cuida do financeiro. Requer '
      + 'SHELTER_FOUNDATION. Default OFF.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_OPERATIONS_V1]: {
    label: 'Abrigos: rotina e estoque',
    description: 'Aba no painel do abrigo com rotinas do dia (quem fez e quando), ordens de manutenção com local interditado, estoque com validade por lote e patrimônio com empréstimo a lares.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_PET_OPS_TABLES_V1]: {
    label: 'Abrigos: tabelas de cuidados',
    description: 'Remédios, consultas, tratamentos, vacinas, adoções e devoluções de todos os pets em tabelas. Substitui as abas Prontuário e Linha do tempo.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_STORE_V1]: {
    label: 'Abrigos: loja',
    description: 'Produtos, pedidos, perguntas e avaliações. Cada abrigo decide se abre a sua ao público.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ACTIONABLE_NOTIFICATIONS_V1]: {
    label: 'Responder convite pelo sino',
    description: 'Aceitar ou recusar um convite sem sair da tela.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_TEAM_V2]: {
    label: 'Abrigos: equipe com permissões',
    description: 'Convites, o que cada pessoa pode fazer, contatos e termos assinados.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_VOLUNTEERS_V2]: {
    label: 'Abrigos: voluntários com agenda',
    description: 'Quem está disponível hoje, contatos e convite para virar equipe. Depende de Voluntários.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_FOSTER_V2]: {
    label: 'Abrigos: lares com disponibilidade',
    description: 'Datas, quantidade e tipo de pet que cada lar aceita, com convite. Depende de Lares temporários.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_MURAL_V2]: {
    label: 'Abrigos: mural completo',
    description: 'Rascunho, publicação agendada, destaque, moderação de comentários e números de cada publicação.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_EXHIBITION_OPS_V1]: {
    label: 'Abrigos: organização das vitrines',
    description: 'Lista de tarefas, transporte, custos, mutirão de saúde e fila de adoção de cada vitrine. Depende de Vitrines.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_DOCUMENTS_V1]: {
    label: 'Abrigos: documentos',
    description: 'Formulários, termos e contratos com versões e quem já aceitou.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_STORE_V2]: {
    label: 'Abrigos: loja com carrinho',
    description: 'Carrinho, pedidos, entrega, variações de produto e números de venda. Depende da Loja.',
  },
  [SHELTER_FEATURE_FLAG.SHELTER_ADOPTER_DASHBOARD_V1]: {
    label: 'Painel de quem adota',
    description: 'Reúne adoções, favoritos, perfil e avisos em uma página.',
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
