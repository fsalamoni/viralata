import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { captureError } from '@/core/services/errorTracker';
import { parseTimestamp } from '@/core/utils/timestamp';

export const AUDIT_ACTION_LABELS = {
  user_profile_updated: 'Perfil atualizado',
  user_banned: 'Usuário banido',
  user_unbanned: 'Banimento removido',
  user_account_deleted: 'Conta excluída (LGPD)',
  club_created: 'Abrigo criado',
  club_updated: 'Abrigo atualizado',
  club_deleted: 'Abrigo excluído',
  admin_club_directory_updated: 'Abrigo moderado no diretório',
  club_invite_regenerated: 'Código de convite do abrigo renovado',
  club_member_joined: 'Ingressou no abrigo',
  club_member_left: 'Saiu do abrigo',
  club_member_removed: 'Membro removido do abrigo',
  club_member_invited: 'Membro convidado para o abrigo',
  club_member_permissions_updated: 'Permissões de administrador alteradas',
  club_admin_added: 'Admin de abrigo adicionado',
  club_admin_removed: 'Admin de abrigo removido',
  club_join_requested: 'Pedido de ingresso no abrigo',
  club_join_approved: 'Pedido de ingresso aprovado',
  club_join_rejected: 'Pedido de ingresso recusado',
  club_invite_accepted: 'Convite de abrigo aceito',
  club_invite_declined: 'Convite de abrigo recusado',
  club_invite_cancelled: 'Convite de abrigo cancelado',
  club_event_created: 'Evento criado',
  club_event_updated: 'Evento atualizado',
  club_event_deleted: 'Evento excluído',
  club_post_deleted: 'Publicação do mural removida',
  club_forum_thread_created: 'Tópico de fórum criado',
  club_forum_thread_updated: 'Tópico de fórum atualizado',
  club_forum_thread_deleted: 'Tópico de fórum excluído',
  club_campaign_created: 'Chamado de doação criado',
  club_campaign_updated: 'Chamado de doação atualizado',
  club_campaign_deleted: 'Chamado de doação excluído',
  club_ledger_entry_created: 'Lançamento financeiro registrado',
  club_ledger_entry_deleted: 'Lançamento financeiro removido',
  shelter_ledger_entry_created: 'Lançamento do abrigo registrado',
  shelter_ledger_entry_deleted: 'Lançamento do abrigo removido',
  shelter_ledger_entry_reversed: 'Lançamento do abrigo estornado',
  shelter_ledger_receipt_attached: 'Comprovante anexado a lançamento do abrigo',
  shelter_ledger_imported: 'Extrato bancário importado no abrigo',
  shelter_budget_saved: 'Orçamento anual do abrigo salvo',
  shelter_finance_year_closed: 'Ano financeiro do abrigo fechado',
  shelter_finance_year_reopened: 'Ano financeiro do abrigo reaberto',
  shelter_finance_opinion_given: 'Parecer sobre as contas do abrigo registrado',
  shelter_routine_saved: 'Rotina do abrigo salva',
  shelter_routine_deleted: 'Rotina do abrigo excluída',
  shelter_maintenance_saved: 'Ordem de manutenção do abrigo salva',
  shelter_maintenance_status: 'Ordem de manutenção do abrigo atualizada',
  shelter_stock_item_saved: 'Item de estoque do abrigo salvo',
  shelter_stock_item_deleted: 'Item de estoque do abrigo excluído',
  club_verification_requested: 'Selo de verificado pedido',
  club_verification_approved: 'Selo de verificado concedido',
  club_verification_refused: 'Selo de verificado recusado ou retirado',
  shelter_sponsor_saved: 'Parceiro do abrigo salvo',
  shelter_sponsor_renewed: 'Parceria do abrigo renovada',
  shelter_sponsor_ended: 'Parceria do abrigo encerrada',
  shelter_certificate_saved: 'Certidão ou licença do abrigo salva',
  shelter_certificate_deleted: 'Certidão ou licença do abrigo excluída',
  shelter_ombud_answered: 'Ouvidoria do abrigo atualizada',
  shelter_announcement_sent: 'Comunicado do abrigo enviado',
  shelter_godparent_settings_saved: 'Convite para padrinhos salvo',
  shelter_godparent_saved: 'Padrinho do abrigo salvo',
  shelter_godparent_confirmed: 'Contribuição de padrinho confirmada',
  shelter_godparent_unconfirmed: 'Contribuição de padrinho desfeita',
  shelter_asset_saved: 'Bem do abrigo salvo',
  shelter_asset_lent: 'Bem do abrigo emprestado',
  shelter_asset_returned: 'Bem do abrigo devolvido',
  shelter_asset_retired: 'Baixa em bem do abrigo',
  shelter_asset_restored: 'Baixa em bem do abrigo desfeita',
  shelter_asset_deleted: 'Bem do abrigo excluído',
  pet_created: 'Pet cadastrado',
  pet_updated: 'Pet atualizado',
  pet_deleted: 'Pet removido',
  adoption_completed: 'Adoção concluída',
  adoption_interest_registered: 'Interesse em adoção registrado',
  interest_status_updated: 'Status de interesse atualizado',
  adoption_rating_created: 'Avaliação pós-adoção registrada',
  abuse_report_created: 'Denúncia de maus-tratos registrada',
  platform_feature_flag_changed: 'Feature flag alterada (admin)',
  platform_settings_updated: 'Configurações globais alteradas',
  community_created: 'Comunidade criada',
  community_updated: 'Comunidade atualizada',
  community_deleted: 'Comunidade excluída',
  community_post_created: 'Post publicado na comunidade',
  community_post_deleted: 'Post removido da comunidade',
  // ─── Fase 19: Termos legais (Guia de Implementação Legal v2) ─────
  // Cada aceite é gravado com `document_version` + `signature_text`
  // + `ip_address` (best-effort via header CF) + `user_agent`. Esses
  // campos atendem ao requisito jurídico do art. 6º da Lei 14.063/2020
  // (assinatura eletrônica) + art. 37 da LGPD (registro de operações).
  terms_accepted: 'Termos de Uso aceitos (cadastro)',
  privacy_policy_accepted: 'Política de Privacidade aceita (cadastro)',
  code_of_conduct_accepted: 'Código de Conduta aceito (cadastro)',
  adoption_terms_accepted: 'Termo de Adoção assinado',
  donation_terms_accepted: 'Política de Doações aceita',
  volunteer_terms_accepted: 'Termo de Voluntariado aceito',
  foster_terms_accepted: 'Termo de Lar Temporário aceito',
  shelter_terms_accepted: 'Termo de Adesão de Abrigo aceito (com DPA)',
  // ─── Fase 21: Platform health (admin master) ─────────────────────
  platform_admin_promoted: 'Platform admin promovido',
  platform_admin_demoted: 'Platform admin rebaixado',
  platform_alert_config_created: 'Configuração de alerta criada',
  platform_alert_config_updated: 'Configuração de alerta atualizada',
  platform_alert_config_deleted: 'Configuração de alerta removida',
  platform_alert_triggered: 'Alerta da plataforma disparado',
  platform_billing_summary_updated: 'Resumo de billing da plataforma atualizado',
  // ─── LGPD Art. 18 VI: cascade-anonymize de dados de voluntário ────
  // Disparado por deleteAccountService ao excluir conta. Mantém
  // terms_accepted_at/terms_version (Lei 14.063/2020) e remove demais PII.
  volunteer_data_anonymized: 'Dados de voluntário anonimizados (LGPD)',
  // ─── TASK-233: ações de voluntariado disparadas por volunteerProfileService
  // e volunteerParticipationService. Sem label, o admin audit exibe o slug
  // cru (fallback `action`), o que dificulta a leitura da trilha.
  volunteer_joined_shelter: 'Voluntário ingressou no abrigo',
  volunteer_profile_created: 'Perfil de voluntário criado',
  volunteer_profile_updated: 'Perfil de voluntário atualizado',
  volunteer_roster_updated: 'Vínculo de voluntário atualizado',
  volunteer_roster_deleted: 'Vínculo de voluntário removido',
  volunteer_participation_created: 'Participação de voluntário criada',
  volunteer_participation_updated: 'Participação de voluntário atualizada',
  volunteer_participation_deleted: 'Participação de voluntário removida',
  volunteer_check_in: 'Check-in de voluntário em turno',
  volunteer_check_out: 'Check-out de voluntário de turno',
  volunteer_consent_withdrawn: 'Consentimento de voluntariado revogado (LGPD)',
  cookie_consent_recorded: 'Consentimento de cookies registrado',
  admin_broadcast_sent: 'Notificação segmentada enviada (admin)',
  // ─── TASK-350: Community engagement (curtidas, comentários, RSVP, eventos) ───
  community_post_liked: 'Post da comunidade curtido',
  community_post_unliked: 'Curtida em post da comunidade removida',
  community_post_commented: 'Comentário em post da comunidade criado',
  community_comment_deleted: 'Comentário em post da comunidade removido',
  community_event_rsvp_created: 'RSVP em evento de comunidade registrado',
  community_event_rsvp_cancelled: 'RSVP em evento de comunidade cancelado',
  community_event_created: 'Evento de comunidade criado',
  community_event_updated: 'Evento de comunidade atualizado',
  community_event_deleted: 'Evento de comunidade removido',
  community_forum_thread_created: 'Tópico de fórum de comunidade criado',
  community_forum_thread_updated: 'Tópico de fórum de comunidade atualizado',
  community_forum_thread_deleted: 'Tópico de fórum de comunidade removido',
};

// ─── TASK-217: Categorias de retenção (auditLogPurgeCron) ──────────────
//
// Cada audit log recebe `category` derivado de `action`. A categoria
// determina o prazo de retenção aplicado pelo cron de purge no
// server (functions/auditLogPurgeCronCore.js):
//   - operational:     180 dias (Marco Civil Art. 15)
//   - term_acceptance: 1825 dias (Lei 14.063/2020 art. 6º — prova legal)
//   - payment:         2555 dias (Receita Federal)
//
// Os sets DEVEM ficar em sync com os do server. Mudanças aqui
// exigem rodar functions/auditLogPurgeCron.test.js para validar o
// lado server.
//
// Não exportamos um audit service unificado client/server porque o
// functions/ runtime é CommonJS/Admin SDK e este arquivo roda no
// browser via Firebase Web SDK — boundary incompatível.
export const AUDIT_TERM_ACCEPTANCE_ACTIONS = new Set([
  'terms_accepted',
  'privacy_policy_accepted',
  'code_of_conduct_accepted',
  'adoption_terms_accepted',
  'donation_terms_accepted',
  'volunteer_terms_accepted',
  'foster_terms_accepted',
  'shelter_terms_accepted',
  'terms_acceptance_recorded',
]);

export const AUDIT_PAYMENT_ACTIONS = new Set([
  'donation_received',
  'donation_failed',
  'subscription_started',
  'subscription_cancelled',
  'payment_refunded',
]);

export function classifyAuditCategory(action) {
  if (AUDIT_TERM_ACCEPTANCE_ACTIONS.has(action)) return 'term_acceptance';
  if (AUDIT_PAYMENT_ACTIONS.has(action)) return 'payment';
  return 'operational';
}

// ─── TASK-351: target_user_id + correlation_id ────────────────────────
//
// `target_user_id`: UID do usuário diretamente afetado pela ação.
// Usado quando actor ≠ target (ex: admin bane usuário X).
// Quando omitted/null, o consumer pode inferir target_user_id = actor_id
// para ações onde actor==target.
//
// `correlation_id`: UUID que encadeia múltiplas entradas de auditoria
// pertencentes a uma mesma operação lógica (ex: cascade delete de pet
// + adoção + aceite de termo = mesmo correlation_id). Gerado pelo
// caller e passado para todas as sub-operações. Valor null/undefined
// é aceitável — o campo simplesmente não é写入ado.
export async function createAuditLog({
  action,
  actor,
  userId = null,
  userName = null,
  userEmail = null,
  targetUserId = null,
  correlationId = null,
  details = {},
}) {
  if (!actor?.uid || !action) return;

  const actorName = actor.displayName || actor.email || actor.uid;
  const createdAtMs = Date.now();

  // IP best-effort. Em produção (Firebase Hosting), a plataforma
  // recebe o IP real via cabeçalho CF-Connecting-IP, mas a função
  // de auditoria roda no client e não tem acesso direto. Aqui
  // ficamos com "client-unknown" e o IP real fica registrado no
  // Cloud Function (Fase 19, fluxo de assinatura eletrônica). Para
  // os aceites do cadastro (onboarding), o registro é suficiente
  // para conformidade com a Lei 14.063/2020 nível básico, pois o
  // UID do usuário + timestamp + user_agent + hash do nome são
  // registrados.
  const ip_address = (typeof window !== 'undefined' && window.__CF_CONNECTING_IP)
    || (typeof globalThis !== 'undefined' && globalThis.__CF_CONNECTING_IP)
    || 'client-unknown';
  const user_agent = (typeof navigator !== 'undefined' && navigator.userAgent) || 'unknown';

  const doc = {
    log_number: Number(`${createdAtMs}${randomNumericSuffix()}`),
    action,
    action_label: AUDIT_ACTION_LABELS[action] || action,
    category: classifyAuditCategory(action),
    actor_id: actor.uid,
    actor_name: actorName,
    actor_email: actor.email || '',
    user_id: userId || actor.uid,
    user_name: userName || actorName,
    user_email: userEmail || actor.email || '',
    ip_address,
    user_agent,
    details,
    created_at_ms: createdAtMs,
    created_at: serverTimestamp(),
  };

  // TASK-351: target_user_id — presente quando actor ≠ target
  if (targetUserId) {
    doc.target_user_id = targetUserId;
  }

  // TASK-351: correlation_id — encadeamento de operações lógicas
  if (correlationId) {
    doc.correlation_id = correlationId;
  }

  try {
    await addDoc(collection(db, 'audit_logs'), doc);
    return { ok: true };
  } catch (err) {
    // Inner try/catch: createAuditLog is the low-level writer and NEVER
    // throws (audit must not break business operations). Returns
    // { ok: false, error } so wrappers (safeCreateAuditLog) can detect
    // failure and re-throw. Visibility is delegated to safeCreateAuditLog
    // for callers that opt in. We still log here as a last-resort sink.
    logger.error('Audit log failed:', err);
    return { ok: false, error: err };
  }
}

/**
 * Counter local (in-memory) de falhas de auditoria. Reseta a cada page
 * load — serve apenas como sinal de smoke em runtime. Quando o Sentry
 * SDK for wireado (TASK-239), este contador vira um gauge exposto lá.
 *
 * Estrutura: { total: number, byAction: Record<string, number> }
 */
const auditFailureCounter = { total: 0, byAction: {} };

/** Snapshot do contador — útil pra healthchecks e dashboards futuros. */
export function getAuditFailureStats() {
  return {
    total: auditFailureCounter.total,
    byAction: { ...auditFailureCounter.byAction },
  };
}

/**
 * Reset do contador — apenas para testes.
 * @internal
 */
export function __resetAuditFailureCounter() {
  auditFailureCounter.total = 0;
  auditFailureCounter.byAction = {};
}

/**
 * Wrapper para `createAuditLog` que NUNCA falha em silêncio.
 *
 * LGPD Art. 37 ("registro das operações de tratamento") + Marco Civil
 * Art. 10 (§2º) exigem que o registro de tratamento seja observável.
 * Uma falha de auditoria engolida via `.catch(() => {})` é uma lacuna
 * de proteção de dados — equivale a apagar o registro sem justificativa.
 *
 * Comportamento:
 *  1. Tenta gravar o log via `createAuditLog`.
 *  2. Em caso de falha: registra via `logger.error` (visível em console
 *     e em qualquer sink de log futuro), incrementa `auditFailureCounter`
 *     (sinal de smoke observável em runtime), e re-lança o erro.
 *  3. O re-throw permite que o caller ESCOLHA entre:
 *      a) deixar borbulhar (operação de negócio falha — estrito);
 *      b) capturar com `.catch` para manter não-bloqueante (caso
 *         comum: a operação já commitou e reverter seria pior que
 *         um log faltando — mas o log da falha fica visível).
 *  4. Quando o Sentry SDK for wireado (TASK-239), adicionar:
 *      `Sentry.captureException(err, { tags: { audit_failure: true, action } })`
 *      neste mesmo ponto.
 *
 * Por que NÃO `.catch(() => {})`: viola o requisito de "registro
 * das operações de tratamento" — uma falha silenciosa é um gap de
 * proteção de dados.
 *
 * @param {object} payload - mesmo payload de `createAuditLog`
 * @returns {Promise<void>} resolve em sucesso; rejeita com o erro
 *   original se a gravação falhar
 *
 * @example
 *   // Não-bloqueante (audit falha não derruba a operação):
 *   safeCreateAuditLog({ action: 'volunteer_joined_shelter', actor, details })
 *     .catch(err => logger.warn('audit_log', { err: String(err) }));
 *
 *   // Estrito (audit falha derruba a operação):
 *   await safeCreateAuditLog({ action: 'terms_accepted', actor, details });
 */
export function safeCreateAuditLog(payload) {
  return Promise.resolve(createAuditLog(payload)).then((result) => {
    if (result && result.ok === false) {
      const err = result.error || new Error('audit_log_failed');
      auditFailureCounter.total += 1;
      const actionTag = payload?.action || 'unknown';
      auditFailureCounter.byAction[actionTag] = (auditFailureCounter.byAction[actionTag] || 0) + 1;

      logger.error('[AUDIT_FAILURE]', {
        action: actionTag,
        err: err?.message || String(err),
        stack: err?.stack,
      });

      // TASK-951: vai para o Sentry quando há DSN; senão fila local do errorTracker.
      captureError(err, { audit_failure: true, action: actionTag });

      throw err;
    }
    return result;
  });
}

/**
 * Adds entropy to the millisecond timestamp so visible log numbers remain
 * unique when several records are created nearly simultaneously.
 */
function randomNumericSuffix() {
  if (globalThis.crypto?.getRandomValues) {
    const values = new Uint16Array(1);
    globalThis.crypto.getRandomValues(values);
    return String(values[0]).padStart(5, '0');
  }
  return String(performance.now()).replace(/\D/g, '').slice(-5).padStart(5, '0');
}

export function formatAuditDate(value, fallbackMs) {
  const date = toDate(value) || (fallbackMs ? new Date(fallbackMs) : null);
  if (!date) return '—';
  return date.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.seconds === 'number') return new Date(value.seconds * 1000);
  if (typeof value.toDate === 'function') return value.toDate();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
