import {
  addDoc, collection, getDocs, limit, or, orderBy, query, serverTimestamp, startAfter, where,
} from 'firebase/firestore';
import { db } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';
import { captureError } from '@/core/services/errorTracker';
import { parseTimestamp } from '@/core/utils/timestamp';

export const AUDIT_ACTION_LABELS = {
  user_profile_updated: 'Perfil atualizado',
  user_banned: 'Conta suspensa',
  user_unbanned: 'Conta liberada',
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
  club_admin_added: 'Administrador de abrigo adicionado',
  club_admin_removed: 'Administrador de abrigo removido',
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
  platform_feature_flag_changed: 'Recurso ligado ou desligado',
  platform_settings_updated: 'Configurações da plataforma alteradas',
  community_created: 'Comunidade criada',
  community_updated: 'Comunidade atualizada',
  community_deleted: 'Comunidade excluída',
  community_post_created: 'Publicação feita na comunidade',
  community_post_deleted: 'Publicação removida da comunidade',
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
  shelter_terms_accepted: 'Termo de adesão do abrigo aceito',
  // ─── Fase 21: Platform health (admin master) ─────────────────────
  platform_admin_promoted: 'Pessoa virou administradora da plataforma',
  platform_admin_demoted: 'Pessoa saiu da administração da plataforma',
  platform_alert_config_created: 'Configuração de alerta criada',
  platform_alert_config_updated: 'Configuração de alerta atualizada',
  platform_alert_config_deleted: 'Configuração de alerta removida',
  platform_alert_triggered: 'Alerta da plataforma disparado',
  platform_billing_summary_updated: 'Resumo de custos atualizado',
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
  volunteer_check_in: 'Voluntário chegou ao turno',
  volunteer_check_out: 'Voluntário saiu do turno',
  volunteer_consent_withdrawn: 'Consentimento de voluntariado revogado (LGPD)',
  cookie_consent_recorded: 'Consentimento de cookies registrado',
  admin_broadcast_sent: 'Aviso enviado pela administração',
  // ─── TASK-350: Community engagement (curtidas, comentários, RSVP, eventos) ───
  community_post_liked: 'Post da comunidade curtido',
  community_post_unliked: 'Curtida em post da comunidade removida',
  community_post_commented: 'Comentário em post da comunidade criado',
  community_comment_deleted: 'Comentário em post da comunidade removido',
  community_event_rsvp_created: 'Presença confirmada em evento da comunidade',
  community_event_rsvp_cancelled: 'Presença cancelada em evento da comunidade',
  community_event_created: 'Evento de comunidade criado',
  community_event_updated: 'Evento de comunidade atualizado',
  community_event_deleted: 'Evento de comunidade removido',
  community_forum_thread_created: 'Tópico de fórum de comunidade criado',
  community_forum_thread_updated: 'Tópico de fórum de comunidade atualizado',
  community_forum_thread_deleted: 'Tópico de fórum de comunidade removido',
  community_invite_code_generated: 'Código de convite da comunidade criado',
  community_member_joined: 'Pessoa entrou na comunidade',
  community_member_role_updated: 'Papel na comunidade alterado',
  community_member_permissions_updated: 'Permissões na comunidade alteradas',
  community_member_removed: 'Pessoa removida da comunidade',
  adoption_application_submitted: 'Pedido de adoção enviado',
  adoption_application_decided: 'Pedido de adoção respondido',
  adoption_application_cancelled: 'Pedido de adoção cancelado',
  adoption_interest_deleted: 'Interesse em adoção removido',
  adopter_profile_created: 'Perfil de adotante criado',
  adopter_profile_updated: 'Perfil de adotante atualizado',
  adopter_consent_recorded: 'Consentimento de adotante registrado',
  post_adoption_returned: 'Pet devolvido após a adoção',
  pet_transferred_to_shelter: 'Pet passou para o abrigo',
  pet_photo_uploaded: 'Foto de pet enviada',
  pet_photo_updated: 'Foto de pet alterada',
  pet_photo_soft_deleted: 'Foto de pet removida',
  pet_photo_restored: 'Foto de pet recuperada',
  shelter_animal_profile_updated: 'Ficha do pet atualizada',
  shelter_animal_rescue_number_assigned: 'Número de resgate definido',
  timeline_event_added: 'Registro incluído no histórico do pet',
  timeline_event_updated: 'Registro do histórico do pet alterado',
  timeline_event_deleted: 'Registro do histórico do pet excluído',
  medical_record_created: 'Registro de saúde criado',
  medical_record_updated: 'Registro de saúde alterado',
  medical_record_deleted: 'Registro de saúde excluído',
  medication_created: 'Remédio cadastrado',
  medication_updated: 'Remédio alterado',
  medication_cancelled: 'Remédio cancelado',
  medication_completed: 'Tratamento com remédio concluído',
  foster_placement_proposed: 'Lar temporário proposto',
  foster_placement_accepted: 'Lar temporário aceito',
  foster_placement_extended: 'Lar temporário prorrogado',
  foster_placement_ended: 'Lar temporário encerrado',
  foster_placement_cancelled: 'Lar temporário cancelado',
  foster_availability_updated: 'Disponibilidade de lar atualizada',
  exhibition_created: 'Vitrine criada',
  exhibition_updated: 'Vitrine atualizada',
  exhibition_started: 'Vitrine iniciada',
  exhibition_completed: 'Vitrine concluída',
  exhibition_cancelled: 'Vitrine cancelada',
  exhibition_pet_added: 'Pet incluído na vitrine',
  exhibition_pet_removed: 'Pet retirado da vitrine',
  exhibition_shift_created: 'Turno de vitrine criado',
  exhibition_shift_updated: 'Turno de vitrine alterado',
  exhibition_shift_deleted: 'Turno de vitrine excluído',
  exhibition_post_event_logged: 'Resultado da vitrine registrado',
  exhibition_ops_planning_updated: 'Planejamento da vitrine atualizado',
  exhibition_ops_checklist_added: 'Tarefa da vitrine criada',
  exhibition_ops_checklist_toggled: 'Tarefa da vitrine marcada',
  exhibition_ops_checklist_removed: 'Tarefa da vitrine excluída',
  exhibition_ops_logistics_added: 'Item de logística da vitrine criado',
  exhibition_ops_logistics_updated: 'Item de logística da vitrine alterado',
  exhibition_ops_logistics_removed: 'Item de logística da vitrine excluído',
  exhibition_ops_health_added: 'Atendimento de saúde da vitrine criado',
  exhibition_ops_health_updated: 'Atendimento de saúde da vitrine alterado',
  exhibition_ops_health_removed: 'Atendimento de saúde da vitrine excluído',
  exhibition_ops_adoption_added: 'Adoção em andamento na vitrine criada',
  exhibition_ops_adoption_updated: 'Adoção em andamento na vitrine alterada',
  exhibition_ops_adoption_removed: 'Adoção em andamento na vitrine excluída',
  club_mural_post_created: 'Publicação feita no mural',
  club_mural_post_updated: 'Publicação do mural alterada',
  club_mural_post_status_changed: 'Situação da publicação do mural alterada',
  club_mural_comment_hidden: 'Comentário do mural escondido',
  club_mural_comment_unhidden: 'Comentário do mural mostrado de novo',
  club_post_created: 'Publicação feita pelo abrigo',
  club_post_updated: 'Publicação do abrigo alterada',
  club_chat_thread_opened: 'Conversa com o abrigo aberta',
  club_ledger_category_created: 'Categoria financeira criada',
  club_ledger_category_updated: 'Categoria financeira alterada',
  club_ledger_category_deleted: 'Categoria financeira excluída',
  club_donation_created: 'Doação registrada',
  club_donation_updated: 'Doação alterada',
  club_donation_funds_added: 'Valor somado à doação',
  club_donation_deleted: 'Doação excluída',
  club_donation_receipt_submitted: 'Comprovante de doação enviado',
  club_donation_receipt_status_updated: 'Comprovante de doação conferido',
  club_donation_receipt_deleted: 'Comprovante de doação excluído',
  club_member_profile_updated: 'Dados de membro do abrigo atualizados',
  club_campaign_funds_added: 'Valor somado à campanha',
  shelter_donation_created: 'Campanha de doação criada',
  shelter_donation_updated: 'Campanha de doação alterada',
  shelter_donation_funds_added: 'Valor somado à campanha de doação',
  shelter_donation_deleted: 'Campanha de doação excluída',
  shelter_receipt_status_updated: 'Comprovante de campanha conferido',
  shelter_receipt_deleted: 'Comprovante de campanha excluído',
  shelter_document_created: 'Documento do abrigo criado',
  shelter_document_meta_updated: 'Dados do documento alterados',
  shelter_document_body_saved: 'Texto do documento salvo',
  shelter_document_form_saved: 'Formulário do abrigo salvo',
  shelter_document_published: 'Documento do abrigo publicado',
  shelter_document_archived: 'Documento do abrigo arquivado',
  shelter_document_restored: 'Documento do abrigo recuperado',
  shelter_document_deleted: 'Documento do abrigo excluído',
  store_settings_saved: 'Configurações da loja salvas',
  store_product_created: 'Produto criado',
  store_product_updated: 'Produto alterado',
  store_product_status: 'Situação do produto alterada',
  store_product_deleted: 'Produto excluído',
  store_order_created: 'Pedido feito na loja',
  store_order_status: 'Situação do pedido alterada',
  store_order_fulfillment: 'Entrega do pedido atualizada',
  partner_created: 'Parceiro cadastrado',
  partner_updated: 'Parceiro alterado',
  partner_deleted: 'Parceiro excluído',
  partner_banner_created: 'Banner de parceiro criado',
  partner_banner_updated: 'Banner de parceiro alterado',
  partner_banner_deleted: 'Banner de parceiro excluído',
  terms_acceptance_recorded: 'Aceite de termo registrado',
  pet_report_created: 'Anúncio denunciado',
  post_report_created: 'Publicação denunciada',
  topic_report_created: 'Tópico denunciado',
  comment_report_created: 'Comentário denunciado',
  abuse_report_status_changed: 'Situação da denúncia alterada',
  data_export_requested: 'Cópia dos próprios dados baixada',
  user_account_deleted_partial: 'Conta excluída em parte',
  platform_flags_migration_acknowledged: 'Lista de recursos atualizada',
  volunteer_soft_deleted: 'Dados de voluntário excluídos',
  volunteer_data_erased_self_service: 'Voluntário apagou os próprios dados',
  volunteer_document_hard_deleted: 'Documento de voluntário apagado',
  audit_retention_purged: 'Registros antigos apagados',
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

export const AUDIT_PAGE_SIZE = 200;

/** Registros do mais novo ao mais antigo, em páginas: a coleção só cresce. `before` é o `created_at_ms` do último já lido. */
export async function listAuditLogs({ startMs, endMs, before } = {}) {
  if (!db) return [];
  const rules = [orderBy('created_at_ms', 'desc'), limit(AUDIT_PAGE_SIZE)];
  if (startMs) rules.unshift(where('created_at_ms', '>=', startMs));
  if (endMs) rules.unshift(where('created_at_ms', '<=', endMs));
  if (before) rules.push(startAfter(before));
  const snap = await getDocs(query(collection(db, 'audit_logs'), ...rules));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Tudo o que uma pessoa fez ou que fizeram com a conta dela. Ordena aqui para não exigir índice. */
export async function listUserAuditLogs(userId) {
  if (!db || !userId) return [];
  const snap = await getDocs(query(
    collection(db, 'audit_logs'),
    or(...['user_id', 'actor_id', 'target_user_id'].map((field) => where(field, '==', userId))),
  ));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.created_at_ms || 0) - (a.created_at_ms || 0));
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
