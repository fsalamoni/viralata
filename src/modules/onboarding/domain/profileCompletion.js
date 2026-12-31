/**
 * O que falta no perfil:
 *  - `isBasicProfileComplete`: nome e cidade. Basta para usar a plataforma.
 *  - `isProfileReadyFor`: feed e radar pedem também as perguntas da casa, porque
 *    escolhem os pets por elas. O pedido de adoção pergunta o que precisa.
 *  - `isAdopterProfileComplete`: tudo isso e o aceite dos termos. É o valor
 *    gravado em `profile_completed`.
 * O aceite dos termos é cobrado pelo cadastro e, em qualquer página, pelo LegalGate.
 */
function hasText(value, min = 1) {
  return String(value || '').trim().length >= min;
}

const HOME_FIELDS = { housing: 'housing_type', walks: 'daily_walks', budget: 'budget_level' };
const hasHome = (p) => Object.values(HOME_FIELDS).every((field) => hasText(p[field]));

export function hasConsent(profile) {
  return profile?.lgpd_consent === true || Boolean(profile?.lgpd_consent_at);
}

export function isBasicProfileComplete(profile) {
  return Boolean(profile) && hasText(profile.full_name) && hasText(profile.city, 2) && hasText(profile.state, 2);
}

export function isAdopterProfileComplete(profile) {
  return isBasicProfileComplete(profile) && hasHome(profile) && hasConsent(profile);
}

/** Páginas que escolhem pets pela moradia, rotina e orçamento da pessoa. */
const MATCH_PATH = /^\/(feed|radar)(?=[/?#]|$)/;

export function needsHomeQuestions(path) {
  return MATCH_PATH.test(path || '');
}

export function isProfileReadyFor(profile, path) {
  return isBasicProfileComplete(profile) && (!needsHomeQuestions(path) || hasHome(profile));
}

/**
 * Etapas do cadastro que ainda faltam, na ordem em que aparecem.
 * @param {object} profile
 * @param {{ home?: boolean }} [options] `home`: inclui as perguntas da casa
 * @returns {Array<'about'|'housing'|'walks'|'household'|'budget'>}
 */
export function missingSteps(profile, { home = false } = {}) {
  const missing = (step) => !hasText(profile[HOME_FIELDS[step]]);
  const steps = [];
  if (!isBasicProfileComplete(profile)) steps.push('about');
  if (home) {
    if (missing('housing')) steps.push('housing');
    if (missing('walks')) steps.push('walks');
    // Quem mora junto é opcional: só perguntar a quem ainda não respondeu nada da casa.
    if (Object.keys(HOME_FIELDS).every(missing)) steps.push('household');
    if (missing('budget')) steps.push('budget');
  }
  return steps;
}
