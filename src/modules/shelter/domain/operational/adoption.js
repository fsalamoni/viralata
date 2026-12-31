/**
 * @fileoverview Domínio: Workflow de Adoção (Fase 3)
 *
 * Define o ciclo de vida de uma application de adoção:
 *   applied → under_review → approved | rejected
 *           → adoption_completed (após assinado termo, Fase 18)
 *           → cancelled (pelo applicant ou abrigo)
 *
 * Subcoleção multi-tenant: `clubs/{clubId}/adoption_workflow/{applicationId}`.
 * Cada application pertence a um abrigo (`shelter_club_id`) — apps
 * cross-abrigo não vazam.
 *
 * @see docs/SHELTER_MGMT_ROADMAP.md § Fase 3 + § 11.1
 */

import { z } from 'zod';

// ─── Estados ────────────────────────────────────────────────────────────

export const APPLICATION_STATUS = Object.freeze([
  'applied',               // Adotante enviou, ainda não visto
  'under_review',          // Equipe do abrigo está revisando
  'approved',              // Aprovado, aguardando assinatura do termo (Fase 18)
  'rejected',              // Recusado (com motivo)
  'adoption_completed',    // Termo assinado, adoção efetiva
  'cancelled',             // Cancelado (pelo applicant ou abrigo)
  'withdrawn',             // Adotante desistiu
]);

// Estados terminais (não mudam mais)
export const TERMINAL_STATUSES = Object.freeze([
  'adoption_completed',
  'rejected',
  'cancelled',
  'withdrawn',
]);

// Transições permitidas (de → para[]). O abrigo pode decidir sem passar por
// "Em análise": essa etapa é opcional, para quem quer sinalizar ao adotante.
const VALID_TRANSITIONS = Object.freeze({
  applied: ['under_review', 'approved', 'rejected', 'cancelled', 'withdrawn'],
  under_review: ['approved', 'rejected', 'cancelled', 'withdrawn'],
  approved: ['adoption_completed', 'cancelled', 'withdrawn'],
  rejected: [], // terminal
  adoption_completed: [], // terminal
  cancelled: [], // terminal
  withdrawn: [], // terminal
});

/**
 * Verifica se a transição `from → to` é válida. Lança erro se não.
 */
export function assertValidTransition(from, to) {
  if (!APPLICATION_STATUS.includes(from)) {
    throw new Error(`Status inválido: ${from}`);
  }
  if (!APPLICATION_STATUS.includes(to)) {
    throw new Error(`Status inválido: ${to}`);
  }
  const allowed = VALID_TRANSITIONS[from] || [];
  if (!allowed.includes(to)) {
    throw new Error('A situação mudou enquanto você olhava. Atualize a página e tente de novo.');
  }
}

// ─── Schema ─────────────────────────────────────────────────────────────

/**
 * Respostas do formulário de aplicação. Adotante preenche antes de submeter.
 * `applicant_uid` é derivado do user logado.
 */
const applicantFormSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().optional(),
  phone: z.string().max(40).optional(),
  // Sobre o adotante
  age: z.number().int().min(16).max(120).optional(),
  household_size: z.number().int().min(1).max(50).optional(),
  has_yard: z.boolean().optional(),
  has_other_pets: z.boolean().optional(),
  other_pets_description: z.string().max(500).optional(),
  has_children: z.boolean().optional(),
  children_ages: z.array(z.number().int().min(0).max(18)).max(10).optional(),
  // Sobre a adoção
  reason_to_adopt: z.string().min(10).max(2000),
  living_arrangement: z.enum(['house', 'apartment', 'rural', 'other']).optional(),
  landlord_allows_pets: z.boolean().optional(),
  // Consentimentos
  agreed_to_home_visit: z.boolean().default(false),
  agreed_to_follow_up: z.boolean().default(false),
}).strict();

/**
 * Schema completo da application. `applicant_uid`, `pet_id`, `shelter_club_id`
 * são setados pelo sistema.
 */
export const adoptionApplicationSchema = z.object({
  pet_id: z.string().min(1).max(128),
  shelter_club_id: z.string().min(1).max(128),
  applicant_uid: z.string().min(1).max(128),
  applicant_form: applicantFormSchema,
  status: z.enum(APPLICATION_STATUS).default('applied'),
  decision_notes: z.string().max(2000).optional(),  // nota do abrigo ao decidir
  decided_by_uid: z.string().max(128).optional(),
  decided_at: z.string().datetime().optional(),
  // Audit
  created_at: z.unknown().optional(),
  updated_at: z.unknown().optional(),
}).strict();

/**
 * Schema de "submit" (criação pelo adotante). Não inclui campos do abrigo.
 *
 * FASE 19 (Bloco 4): `terms_signature_text` é OPCIONAL para preservar
 * backward-compat com a Fase 3 (já em produção). Quando presente,
 * gera os campos imutáveis `terms_accepted_at` + `terms_version` +
 * `signature_text` no doc da application. A UI gated pela feature
 * flag `SHELTER_LEGAL_TERMS_V1` envia sempre que a flag está ON.
 */
export const submitApplicationSchema = z.object({
  pet_id: z.string().min(1).max(128),
  // Nome do pet no momento do pedido, para listas e avisos sem outra leitura.
  pet_name: z.string().max(120).optional(),
  shelter_club_id: z.string().min(1).max(128),
  applicant_form: applicantFormSchema,
  // Respostas às perguntas que o abrigo configurou no cadastro do pet.
  form_answers: z.record(z.string().max(2000)).optional(),
  // Fase 19: assinatura do Termo de Adoção (Lei 14.063/2020).
  // Opcional para backward-compat.
  terms_signature_text: z.string().min(3).max(120).optional(),
}).strict();

/**
 * Schema de "decisão" (mudança de status pelo abrigo). Inclui notas e
 * quem decidiu.
 */
export const decideApplicationSchema = z.object({
  to_status: z.enum(APPLICATION_STATUS),
  decision_notes: z.string().max(2000).optional(),
}).strict();

// ─── Conversa com o abrigo ──────────────────────────────────────────────

export const INTERVIEW_MODES = Object.freeze([
  { value: 'video', label: 'Vídeo', placeLabel: 'Link da chamada', placeHint: 'Ex.: link do Google Meet' },
  { value: 'phone', label: 'Telefone', placeLabel: 'Quem liga', placeHint: 'Ex.: nós ligamos para você' },
  { value: 'in_person', label: 'Presencial', placeLabel: 'Endereço', placeHint: 'Ex.: Rua das Flores, 100' },
]);

export const interviewMode = (value) => INTERVIEW_MODES.find((m) => m.value === value) || null;

export const scheduleInterviewSchema = z.object({
  at: z.string().datetime(),
  mode: z.enum(INTERVIEW_MODES.map((m) => m.value)),
  place: z.string().trim().max(300).optional(),
}).strict();

/** "sábado, 10 de janeiro, 15:30" */
export function formatInterviewDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const day = date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  return `${day}, ${date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

// ─── Entrega ────────────────────────────────────────────────────────────

/** Entrega do pet: dia (`AAAA-MM-DD`) e assinatura de quem representa o abrigo. */
export const completeAdoptionSchema = z.object({
  delivered_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  signature_text: z.string().trim().min(3).max(120),
}).strict();

// ─── Helpers ────────────────────────────────────────────────────────────

export const APPLICATION_STATUS_LABELS = Object.freeze({
  applied: 'Recebida',
  under_review: 'Em análise',
  approved: 'Aprovada',
  rejected: 'Recusada',
  adoption_completed: 'Adoção concluída',
  cancelled: 'Cancelada',
  withdrawn: 'Desistiu',
});

export const APPLICATION_STATUS_TONES = Object.freeze({
  applied: 'border-transparent bg-primary/10 text-primary',
  under_review: 'border-transparent bg-highlight/25 text-foreground',
  approved: 'border-transparent bg-success/15 text-success',
  rejected: 'border-transparent bg-destructive/10 text-destructive',
  adoption_completed: 'border-transparent bg-success/15 text-success',
  cancelled: 'border-transparent bg-muted text-muted-foreground',
  withdrawn: 'border-transparent bg-muted text-muted-foreground',
});

/**
 * Indica se a application está terminada (não muda mais).
 */
export function isTerminal(status) {
  return TERMINAL_STATUSES.includes(status);
}

/**
 * Próximos status permitidos a partir de `current`.
 */
export function nextStatuses(current) {
  return VALID_TRANSITIONS[current] || [];
}

// ─── Formulário do adotante ─────────────────────────────────────────────

/** Opções de moradia da tela. Cada uma vira `living_arrangement` + `has_yard`. */
export const HOUSING_OPTIONS = Object.freeze([
  { value: 'house_with_yard', label: 'Casa com quintal', living_arrangement: 'house', has_yard: true },
  { value: 'house_no_yard', label: 'Casa sem quintal', living_arrangement: 'house', has_yard: false },
  { value: 'apartment', label: 'Apartamento', living_arrangement: 'apartment', has_yard: false },
  { value: 'rural', label: 'Sítio ou chácara', living_arrangement: 'rural', has_yard: true },
  { value: 'other', label: 'Outro', living_arrangement: 'other', has_yard: false },
]);

// Valores de `housing_type` gravados pelo questionário de perfil.
const PROFILE_HOUSING = Object.freeze({
  house_with_yard: 'house_with_yard',
  house_no_yard: 'house_no_yard',
  apartment_screened: 'apartment',
  apartment_unscreened: 'apartment',
  farm: 'rural',
});

/** Preenche o pedido com o que a pessoa já informou no cadastro. */
export function applicantDefaults(user, profile) {
  return {
    full_name: profile?.full_name || user?.displayName || '',
    email: user?.email || '',
    phone: profile?.phone || '',
    housing: PROFILE_HOUSING[profile?.housing_type] || '',
    has_other_pets: Array.isArray(profile?.other_pets) && profile.other_pets.some((p) => p && p !== 'none'),
    other_pets_description: '',
    has_children: Boolean(profile?.has_children),
    landlord_allows_pets: false,
    reason_to_adopt: '',
    agreed_to_home_visit: false,
  };
}

/** Converte o estado da tela no `applicant_form` aceito pelo schema. */
export function toApplicantForm(form) {
  const housing = HOUSING_OPTIONS.find((o) => o.value === form.housing);
  const text = (value) => String(value ?? '').trim() || undefined;
  return {
    full_name: text(form.full_name),
    email: text(form.email),
    phone: text(form.phone),
    living_arrangement: housing?.living_arrangement,
    has_yard: Boolean(housing?.has_yard),
    has_other_pets: Boolean(form.has_other_pets),
    other_pets_description: form.has_other_pets ? text(form.other_pets_description) : undefined,
    has_children: Boolean(form.has_children),
    landlord_allows_pets: housing?.value === 'apartment' ? Boolean(form.landlord_allows_pets) : undefined,
    reason_to_adopt: text(form.reason_to_adopt),
    agreed_to_home_visit: Boolean(form.agreed_to_home_visit),
    agreed_to_follow_up: true,
  };
}

const yesNo = (value) => (value ? 'Sim' : 'Não');

/** Linhas legíveis do `applicant_form` para quem decide a adoção. */
export function describeApplicantForm(form) {
  if (!form) return [];
  const housing = HOUSING_OPTIONS.find((o) => o.living_arrangement === form.living_arrangement
    && (o.living_arrangement !== 'house' || o.has_yard === Boolean(form.has_yard)));
  const pets = [yesNo(form.has_other_pets), form.other_pets_description].filter(Boolean).join('. ');
  return [
    ['Moradia', housing?.label],
    ['Condomínio ou locador permite animais', form.landlord_allows_pets === undefined ? null : yesNo(form.landlord_allows_pets)],
    ['Outros animais em casa', form.has_other_pets === undefined ? null : pets],
    ['Crianças em casa', form.has_children === undefined ? null : yesNo(form.has_children)],
    ['Aceita visita do abrigo', form.agreed_to_home_visit === undefined ? null : yesNo(form.agreed_to_home_visit)],
    ['Telefone', form.phone],
    ['E-mail', form.email],
  ].filter(([, value]) => value).map(([label, value]) => ({ label, value }));
}
