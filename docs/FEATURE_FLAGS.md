# Feature Flags — Viralata

> **Gerado automaticamente** por `scripts/generate-feature-flags-doc.cjs` em 2026-12-31.
> Não edite à mão: rode o script e commite. Validação: `node scripts/audit-feature-flags.cjs`.
>
> Fonte de verdade: `DEFAULT_FEATURE_FLAGS` em `src/core/featureFlags.js` e
> `SHELTER_FEATURE_FLAG` em `src/modules/shelter/domain/constants.js`.
> Valor persistido em `platform_settings/global.feature_flags` (editável em `/admin/flags`)
> vence o default. Mudança de default exige critério em
> `FeatureFlagsContext.migration.js` + bump de `FLAGS_MIGRATION_VERSION` (CORE-DIRECTIVES §3).

## Como usar

```jsx
import { useFeatureFlag, FEATURE_FLAG } from '@/core/lib/FeatureFlagsContext';

const enabled = useFeatureFlag(FEATURE_FLAG.SHELTER_REPORTS);
```

## Resumo

| Total | ON por default | OFF por default |
|---|---|---|
| 62 | 32 | 30 |

As páginas redesenhadas (V3) deixaram de ter flag em 2026-12-31: só existe uma
versão de cada tela. `V4_PERSONA_*` e `PLATFORM_MARKETPLACE_V1` seguem OFF por
padrão; quem liga é o admin em `/admin/flags`.

## Flags OFF por default (30)

| Flag | Key | Default | Label | Descrição | Arquivos que leem |
|---|---|---|---|---|---|
| `AD_SLOTS` | `ad_slots` | OFF | Anúncios de rede | Mostra na lista de pets anúncios de uma rede, como o Google AdSense. Enquanto nenhuma rede estiver configurada, não aparece nada. | 2 |
| `COMMUNITY_EVENT_DETAIL_V1` | `community_event_detail_v1` | OFF | Comunidades: página do evento | Cada evento da comunidade ganha página própria, com confirmação de presença. | 2 |
| `EVENT_ACTIONS_V1` | `event_actions_v1` | OFF | Eventos: como chegar e agenda | Rota no mapa e botão de adicionar à agenda nos eventos e nas vitrines. | 1 |
| `HELP_CENTER_V1` | `help_center_v1` | OFF | Ajuda | Perguntas frequentes e o guia do abrigo em oito passos, no rodapé e no menu. | 1 |
| `OFFLINE_BANNER_V1` | `offline_banner_v1` | OFF | Aviso de falta de conexão | Faixa no topo da tela quando o aparelho fica sem internet. | 1 |
| `PAGE_HERO_ENABLED` | `page_hero_enabled` | OFF | Cabeçalho colorido nas páginas | Título das páginas dentro da faixa com as cores da marca. Desligado, vira um título simples. | 1 |
| `PIX_QR_V1` | `pix_qr_v1` | OFF | PIX com QR Code | QR Code e copia e cola nas doações e na loja. O dinheiro vai direto para a chave do abrigo. | 1 |
| `PLATFORM_MARKETPLACE_V1` | `platform_marketplace_v1` | OFF | Mercado com as lojas dos abrigos | Reúne em uma página só os produtos de todos os abrigos, com busca e filtros. Depende da Loja do abrigo. | 1 |
| `SHELTER_ACCOUNTABILITY_V1` | `shelter_accountability_v1` | OFF | Abrigos: prestação de contas completa | Acrescenta à prestação de contas: comprovante por lançamento (privado), estorno no lugar da exclusão, orçamento anual, importação de extrato OFX/CSV e relatório anual fechado com parecer. Depende de Prestação de contas. | 1 |
| `SHELTER_ANNOUNCEMENTS_V1` | `shelter_announcements_v1` | OFF | Abrigos: comunicados por público | Aba em Engajamento para a administração do abrigo avisar membros, voluntários, lares temporários, adotantes ou padrinhos pelo sino do app. Não envia e-mail nem push. | 1 |
| `SHELTER_CERTIFICATES_V1` | `shelter_certificates_v1` | OFF | Abrigos: certidões e licenças | Aba em Configurações com certidões, licenças e mandato da diretoria, arquivo privado, histórico e aviso na Visão Geral 30 dias antes de vencer. Só para quem cuida do financeiro. | 1 |
| `SHELTER_EVENTS_V1` | `shelter_events_v1` | OFF | Eventos da equipe do abrigo | Reuniões, mutirões e confraternizações, com resposta de presença, conversa e certificado em PDF. Aparece na Agenda. | 1 |
| `SHELTER_GODPARENTS_V1` | `shelter_godparents_v1` | OFF | Abrigos: padrinhos mensais | Aba em Financeiro com quem contribui todo mês, confirmação que já lança a receita e lembrete; convite na aba Doações da página pública. O PIX vai direto para o abrigo, sem cobrança automática. | 1 |
| `SHELTER_OMBUD_V1` | `shelter_ombud_v1` | OFF | Abrigos: ouvidoria anônima | Página pública para reclamação, denúncia, sugestão ou elogio, sem registrar quem enviou, com resposta pelo protocolo; aba em Engajamento para a administração responder. | 1 |
| `SHELTER_OPERATIONS_V1` | `shelter_operations_v1` | OFF | Abrigos: rotina e estoque | Aba no painel do abrigo com rotinas do dia (quem fez e quando), ordens de manutenção com local interditado, estoque com validade por lote e patrimônio com empréstimo a lares. | 1 |
| `SHELTER_QR_CHECKIN_V1` | `shelter_qr_checkin_v1` | OFF | Abrigos: presença por QR | Cartaz com QR em Voluntários > Participações; o voluntário registra a chegada e a saída pelo celular, inclusive em visita sem escala. Depende de Voluntários. | 1 |
| `SHELTER_SPONSORS_V1` | `shelter_sponsors_v1` | OFF | Abrigos · parceiros e patrocínios | Aba em Financeiro com quem apoia o abrigo, o combinado e o prazo, aviso na Visão Geral 30 dias antes de terminar, renovação em um toque e vitrine na página pública. Só para quem cuida do financeiro. Requer SHELTER_FOUNDATION. Default OFF. | 1 |
| `SHELTER_VERIFIED_V1` | `shelter_verified_v1` | OFF | Abrigos: selo de verificado | O abrigo pede o selo em Configurações › Dados gerais, a administração da plataforma confere em Admin › Abrigos, e o selo aparece na página e no diretório. Sai sozinho se o nome ou o CNPJ mudar. | 1 |
| `STANDARDIZED_PAGE_LAYOUT` | `standardized_page_layout` | OFF | Mesma largura em todas as páginas | Todas as páginas usam a mesma largura e os mesmos espaços. | 2 |
| `V4_PERSONA_ADOPTER` | `v4_persona_adopter` | OFF | — | — | 1 |
| `V4_PERSONA_COMMUNITY_STAFF` | `v4_persona_community_staff` | OFF | Perfis de uso: comunidade | Menus para quem cuida de uma comunidade. Depende de Perfis de uso. | 1 |
| `V4_PERSONA_DONOR` | `v4_persona_donor` | OFF | Perfis de uso: quem doa um pet | Painel para quem tem um pet para doar. Depende de Perfis de uso. | 1 |
| `V4_PERSONA_ENABLED` | `v4_persona_enabled` | OFF | Perfis de uso | Cada pessoa usa a plataforma como adotante, doador, equipe de abrigo, comunidade ou voluntário, com menus próprios. Os outros recursos de perfil dependem deste. | 3 |
| `V4_PERSONA_PET_TRANSFER` | `v4_persona_pet_transfer` | OFF | Passar pet pessoal para o abrigo | Na página do pet, quem anunciou por conta própria e administra um abrigo pode passar o pet para ele, com os interessados e o histórico. | 1 |
| `V4_PERSONA_PLATFORM_ADMIN` | `v4_persona_platform_admin` | OFF | — | — | 1 |
| `V4_PERSONA_SELECTION` | `v4_persona_selection` | OFF | Perfis de uso: escolha na chegada | No primeiro acesso, a pessoa diz o que veio fazer. Depende de Perfis de uso. | 1 |
| `V4_PERSONA_SHELTER_STAFF` | `v4_persona_shelter_staff` | OFF | Perfis de uso: equipe de abrigo | Menus do abrigo e troca rápida para quem participa de mais de um. Depende de Perfis de uso. | 1 |
| `V4_PERSONA_SWITCHER` | `v4_persona_switcher` | OFF | Perfis de uso: botão de trocar | Botão no topo para mudar de perfil, para quem tem mais de um. Depende de Perfis de uso. | 1 |
| `V4_PERSONA_VOLUNTEER` | `v4_persona_volunteer` | OFF | Perfis de uso: voluntário | Menus para quem é voluntário em um ou mais abrigos. Depende de Perfis de uso. | 1 |
| `V4_PERSONA_VOLUNTEER_POOL` | `v4_persona_volunteer_pool` | OFF | — | — | 1 |

## Flags ON por default (32)

| Flag | Key | Default | Label | Descrição | Arquivos que leem |
|---|---|---|---|---|---|
| `ADMIN_PARTNER_SPACES_V1` | `admin_partner_spaces_v1` | **ON** | — | — | 1 |
| `MOCK_DATA_PANEL` | `mock_data_panel` | **ON** | Dados de demonstração | Mostra, na Administração, a tela que coloca e tira pets, abrigos e pessoas de exemplo. | 2 |
| `PUBLIC_PARTNER_BANNERS_V1` | `public_partner_banners_v1` | **ON** | Parceiros: banners para o público | Mostra os banners que estão no ar na lista de pets, na página do pet e na página da comunidade. O cadastro fica em Administração, Parceiros. | 1 |
| `SHELTER_ACTIONABLE_NOTIFICATIONS_V1` | `shelter_actionable_notifications_v1` | **ON** | Responder convite pelo sino | Aceitar ou recusar um convite sem sair da tela. | 1 |
| `SHELTER_ADOPTER_DASHBOARD_V1` | `shelter_adopter_dashboard_v1` | **ON** | Painel de quem adota | Reúne adoções, favoritos, perfil e avisos em uma página. | 1 |
| `SHELTER_ADOPTION_WORKFLOW` | `shelter_adoption_workflow` | **ON** | Abrigos: etapas da adoção | Do pedido à entrega: conversa, visita, aprovação, adaptação e devolução. | 2 |
| `SHELTER_DASHBOARD` | `shelter_dashboard` | **ON** | Abrigos: para resolver hoje | Lista no início do painel do abrigo com o que espera pela equipe: pedidos de adoção, conversas do dia, remédios, tarefas, rotina, estoque, lares temporários, comprovantes e pedidos da loja. Cada linha abre a aba onde se resolve. | 1 |
| `SHELTER_DOCUMENTS_V1` | `shelter_documents_v1` | **ON** | Abrigos: documentos | Formulários, termos e contratos com versões e quem já aceitou. | 1 |
| `SHELTER_DONATIONS` | `shelter_donations` | **ON** | Abrigos: campanhas de doação | Pedidos de ração, remédio ou dinheiro, com meta, prazo e comprovantes. | 4 |
| `SHELTER_EXHIBITION_OPS_V1` | `shelter_exhibition_ops_v1` | **ON** | Abrigos: organização das vitrines | Lista de tarefas, transporte, custos, mutirão de saúde e fila de adoção de cada vitrine. Depende de Vitrines. | 1 |
| `SHELTER_EXHIBITIONS` | `shelter_exhibitions` | **ON** | Abrigos: vitrines | Eventos de adoção com um ou mais abrigos, e o destino de cada pet. | 1 |
| `SHELTER_FCM_V1` | `shelter_fcm_v1` | **ON** | Avisos no celular | Notificações no aparelho, mesmo com o app fechado, para quem permitir. | 1 |
| `SHELTER_FINANCE` | `shelter_finance` | **ON** | Abrigos: prestação de contas | Entradas, saídas, saldo e planilha para o público. | 4 |
| `SHELTER_FOSTER` | `shelter_foster` | **ON** | Abrigos: lares temporários | Cadastro de quem acolhe e o histórico de pets de cada lar. | 3 |
| `SHELTER_FOSTER_V2` | `shelter_foster_v2` | **ON** | Abrigos: lares com disponibilidade | Datas, quantidade e tipo de pet que cada lar aceita, com convite. Depende de Lares temporários. | 1 |
| `SHELTER_FOUNDATION` | `shelter_foundation` | **ON** | Abrigos: painel do abrigo | A base de tudo que é de abrigo. Desligado, os demais recursos de abrigo somem. | 2 |
| `SHELTER_HEALTH_RECORDS` | `shelter_health_records` | **ON** | Abrigos: prontuário | Consultas, cirurgias, exames, vacinas e tratamentos de cada pet. | 2 |
| `SHELTER_INDICATORS` | `shelter_indicators` | **ON** | Abrigos: indicadores | Resultado das vitrines e horas de voluntariado. | 1 |
| `SHELTER_LEGAL_TERMS_V1` | `shelter_legal_terms_v1` | **ON** | Termos e políticas | Páginas legais, aceite dos termos de adoção, voluntariado e abrigo, e o aviso de cookies. | 1 |
| `SHELTER_MEDICATION` | `shelter_medication` | **ON** | Abrigos: remédios | Doses de cada pet, com o que já foi dado e o que falta. | 2 |
| `SHELTER_MURAL_V2` | `shelter_mural_v2` | **ON** | Abrigos: mural completo | Rascunho, publicação agendada, destaque, moderação de comentários e números de cada publicação. | 1 |
| `SHELTER_PET_OPS_TABLES_V1` | `shelter_pet_ops_tables_v1` | **ON** | Abrigos: tabelas de cuidados | Remédios, consultas, tratamentos, vacinas, adoções e devoluções de todos os pets em tabelas. Substitui as abas Prontuário e Linha do tempo. | 1 |
| `SHELTER_PET_TIMELINE` | `shelter_pet_timeline` | **ON** | Abrigos: linha do tempo do pet | Histórico do pet: resgate, vacinas, adoções e devoluções. | 2 |
| `SHELTER_REPORTS` | `shelter_reports` | **ON** | Abrigos: relatórios | Resgates, adoções, devoluções e tempo até a adoção, em gráficos e planilha. | 1 |
| `SHELTER_SECURITY_HARDENING` | `shelter_security_hardening` | **ON** | — | — | 1 |
| `SHELTER_SMART_SEARCH` | `shelter_smart_search` | **ON** | Abrigos: busca geral | Uma busca só para pets, pessoas, lares e vitrines do abrigo. | 4 |
| `SHELTER_STORE_V1` | `shelter_store_v1` | **ON** | Abrigos: loja | Produtos, pedidos, perguntas e avaliações. Cada abrigo decide se abre a sua ao público. | 2 |
| `SHELTER_STORE_V2` | `shelter_store_v2` | **ON** | Abrigos: loja com carrinho | Carrinho, pedidos, entrega, variações de produto e números de venda. Depende da Loja. | 1 |
| `SHELTER_TEAM_V2` | `shelter_team_v2` | **ON** | Abrigos: equipe com permissões | Convites, o que cada pessoa pode fazer, contatos e termos assinados. | 1 |
| `SHELTER_VOLUNTEER_PROFILE_V1` | `shelter_volunteer_profile_v1` | **ON** | Abrigos: voluntários | Perfil, equipe de cada abrigo e turnos com chegada e saída. | 6 |
| `SHELTER_VOLUNTEERS` | `shelter_volunteers` | **ON** | Abrigos: aba de voluntários | Mostra a aba no painel do abrigo. Depende de Voluntários. | 1 |
| `SHELTER_VOLUNTEERS_V2` | `shelter_volunteers_v2` | **ON** | Abrigos: voluntários com agenda | Quem está disponível hoje, contatos e convite para virar equipe. Depende de Voluntários. | 1 |
