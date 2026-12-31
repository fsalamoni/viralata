# Module 05: administração da plataforma

**Path**: `src/modules/admin/`. **Acesso**: `AdminRoute` (`users/{uid}.role == 'platform_admin'`), conferido de novo em `firestore.rules`.

Todas as telas usam `components/AdminPage.jsx` (título, descrição e ações) e leem dados por `hooks/useAdmin.js`.

| Rota | Página | Para quê |
|------|--------|----------|
| `/admin` | `AdminDashboard` | O que resolver (denúncias, abrigos em revisão, pedidos de selo), atalhos com números e últimas ações |
| `/admin/denuncias` | `AdminReports` | Abre em "Para analisar"; resolver, arquivar, reabrir, ver no mapa |
| `/admin/usuarios` | `AdminUsers` | Buscar conta, suspender e liberar, histórico da pessoa; só o dono da plataforma escolhe administradores |
| `/admin/pets` | `AdminPets` | Todos os anúncios; "Sem responsável" junta os de quem excluiu a conta |
| `/admin/organizacoes` | `AdminOrganizations` | Situação na lista pública, destaque, comunidade e pedidos de selo. `?situacao=review` abre filtrado |
| `/admin/comunidades` | `AdminCommunities` | Criar, editar, destacar e excluir comunidades |
| `/admin/notificacoes` | `AdminNotifications` | "Avisos": escrever para um grupo (`BroadcastComposer`) e ver os últimos |
| `/admin/metricas` | `AdminMetrics` | "Números": gráficos por dia, no fuso local |
| `/admin/auditoria` | `AdminAuditLog` | "Histórico de ações": 200 por vez, planilha |
| `/admin/flags` | `AdminFlags` | "Recursos": ligar e desligar. Marca a migração de flags como lida |
| `/admin/configuracoes` | `AdminPlatformSettings` | Só os campos que alguma tela lê |
| `/admin/mock-data` | `AdminMockData` | Dados de demonstração |
| `/admin/parceiros*` | `src/modules/partners` | Ver `06-PARTNERS.md` |

`/admin/saude`, `/admin/alertas` e `/admin/security-alerts` levam a `/admin`; `/admin/admins` e `/admin/personas`, a `/admin/usuarios`. As três primeiras foram retiradas em 2026-12-31 porque nada gravava os dados que mostravam.

## Services

| Arquivo | Faz |
|---------|-----|
| `adminService.js` | Resumo do painel, listas, suspender e liberar contas, situação dos abrigos |
| `adminUsersService.js` | Tornar e tirar administrador |
| `broadcastService.js` | Monta o grupo e envia o aviso; devolve quantas pessoas receberam |
| `metricsService.js` | Séries dos gráficos |
| `src/core/services/auditService.js` | Registro e leitura do histórico; rótulos em `AUDIT_ACTION_LABELS` |

Ação nova no histórico precisa de rótulo em `AUDIT_ACTION_LABELS`, senão a tela mostra o código.
