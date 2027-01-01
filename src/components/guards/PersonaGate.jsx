/**
 * @fileoverview PersonaGate — route guard que valida a persona ativa.
 *
 * Envolve uma rota e:
 *  - Se flag V4_PERSONA_ENABLED está OFF: passa transparente
 *  - Se os lugares estão ligados (`places_v1`): também passa. Não há acesso a
 *    trocar, e cada página confere sozinha o vínculo com o abrigo
 *  - Se persona ativa tem permissão para a rota: passa
 *  - Se a pessoa TEM o acesso exigido, mas outro está ativo: troca sozinho
 *    (a troca não pede confirmação, ver D-PERSONA-SWITCH-NO-CONFIRM)
 *  - Se não tem: redireciona para /acesso OU mostra fallback (render prop)
 *
 * IMPORTANTE: gate é PURAMENTE UX. A segurança real está em
 * Firestore rules (defense-in-depth). PersonaGate NUNCA é
 * a única barreira.
 *
 * @see docs/PLAN_PERSONAS_V4.md v1.1
 * @see docs/AI_GUIDE/13-DECISIONS.md §16
 */

import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useActivePersona } from '@/core/hooks/useActivePersona';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { FEATURE_FLAG } from '@/core/featureFlags';
import { usePlacesEnabled } from '@/core/hooks/usePlaces';
import { isPlatformAdminFromProfile } from '@/core/services/personaService';
import { SELF_SERVICE_PERSONAS } from '@/core/domain/personas';
import { logger } from '@/core/lib/logger';

/**
 * Compara o requisito da rota com a persona ativa do user.
 *
 * @param {object} activePersona - { type, scopeId, hasOnboarding }
 * @param {string|Array<string>|Function} require - tipo exigido ou lista de tipos OU função (active) => bool
 * @param {string} [requireScope] - scopeId específico exigido (ex: clubId)
 * @returns {boolean}
 */
export function checkPersonaRequirement(activePersona, require, requireScope) {
  if (!activePersona) return false;
  if (typeof require === 'function') {
    try {
      return Boolean(require(activePersona));
    } catch (err) {
      logger.error('[PersonaGate] check function failed:', err);
      return false;
    }
  }
  const required = Array.isArray(require) ? require : [require];
  if (!required.includes(activePersona.type)) return false;
  if (requireScope && activePersona.scopeId !== requireScope) return false;
  return true;
}

/**
 * Acesso da pessoa que atende à rota: primeiro os que ela já tem (abrigos,
 * comunidades, pets), depois os que qualquer pessoa pode ligar.
 *
 * @returns {string|null} chave do acesso, ou null se depende de vínculo
 */
export function findPersonaFor(available, require, requireScope) {
  const owned = available.find((p) => checkPersonaRequirement(p, require, requireScope));
  if (owned) return owned.key;
  return SELF_SERVICE_PERSONAS.find(
    (type) => checkPersonaRequirement({ type, scopeId: null }, require, requireScope),
  ) || null;
}

/**
 * PersonaGate component.
 *
 * @param {object} props
 * @param {React.ReactNode} props.children - conteúdo protegido
 * @param {string|Array<string>|Function} props.require - tipo exigido
 * @param {string} [props.requireScope] - scopeId específico
 * @param {React.ReactNode} [props.fallback] - o que mostrar se não autorizado (default: <Navigate to="/acesso" />)
 * @param {boolean} [props.requireOnboarding] - se true, exige persona.hasOnboarding=true
 */
export function PersonaGate({
  children,
  require,
  requireScope,
  fallback,
  requireOnboarding = false,
}) {
  const places = usePlacesEnabled();
  const enabled = useFeatureFlag(FEATURE_FLAG.V4_PERSONA_ENABLED) && !places;
  const { user, userProfile, isLoadingAuth } = useAuth();
  const {
    active, available, setActive, enablePersona, isLoading: isLoadingPersona,
  } = useActivePersona();
  const location = useLocation();

  const isLoading = isLoadingAuth || isLoadingPersona;
  const passes = checkPersonaRequirement(active, require, requireScope);
  const switchTo = enabled && user && !isLoading && !passes && !isPlatformAdminFromProfile(userProfile)
    ? findPersonaFor(available, require, requireScope)
    : null;

  useEffect(() => {
    if (!switchTo) return;
    setActive(switchTo);
    enablePersona(switchTo).catch((err) => logger.warn('[PersonaGate] enablePersona', err?.code));
    // `setActive` muda a cada render do perfil; o gatilho é o acesso escolhido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [switchTo]);

  // Se V4 desabilitada, passa direto
  if (!enabled) return children;

  // Loading state
  if (isLoading || switchTo) {
    return null; // ou um spinner — caller decide
  }

  // Não autenticado → não bloqueia aqui (ProtectedRoute cuida)
  if (!user) return children;

  // Admin override (D-PERSONA-ADMIN-OVERRIDE): o platform_admin vê TUDO,
  // independentemente da persona ativa. Nunca é bloqueado por um gate de UX.
  if (isPlatformAdminFromProfile(userProfile)) return children;

  const passesOnboarding = !requireOnboarding || active.hasOnboarding;

  if (passes && passesOnboarding) {
    return children;
  }

  // Não autorizado — usa fallback ou redireciona para /acesso
  if (fallback) return fallback;

  return (
    <Navigate
      to="/acesso"
      state={{ from: location.pathname, reason: 'persona_mismatch' }}
      replace
    />
  );
}

export default PersonaGate;
