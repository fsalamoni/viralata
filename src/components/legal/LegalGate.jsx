/**
 * @fileoverview LegalGate — gate global para aceites de termos/contratos
 * pendentes (TASK-401 parte 2).
 *
 * **Comportamento**:
 *  - Roda após login (depois de OnboardingGate)
 *  - Lê aceites canônicos em `users/{uid}/terms_acceptances/`
 *  - Compara com `CURRENT_TERMS_VERSION` de cada tipo
 *  - Se há pendente, renderiza TermsAcceptanceModal com **apenas os tipos
 *    pendentes** (não reapresenta o que já está aceito na versão atual)
 *  - Modal fica em tela cheia (não pode fechar sem aceitar) — Lei 14.063/2020
 *
 * **Quando aparece**:
 *  1. User ainda não aceitou nada (o cadastro já pede o aceite no fim)
 *  2. Admin bumpou `CURRENT_TERMS_VERSION` de um termo existente
 *  3. User foi criado pelo admin (mock-data) sem passar pelo fluxo
 *
 * **Quando NÃO aparece**:
 *  - Termos já aceitos na versão atual
 *  - User anônimo
 *  - User não terminou onboarding
 *  - Rotas de auth/onboarding/legal (whitelist)
 */
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { acceptTerms, getPendingTypes } from '@/modules/shelter/services/termsAcceptanceService';
import { MANDATORY_TERMS_FOR_SIGNUP } from '@/modules/shelter/domain/legal/terms';
import TermsAcceptanceModal from '@/modules/shelter/components/legal/TermsAcceptanceModal';
import { hasConsent } from '@/modules/onboarding/domain/profileCompletion';
import { logger } from '@/core/lib/logger';
import { plural } from '@/core/utils/plural';

// /perfil e /preferencias: quem não aceita os termos ainda pode sair, baixar os dados e excluir a conta.
const LEGAL_ALLOWED_PATHS = [
  '/onboarding',
  '/login',
  '/politica-privacidade',
  '/termos',
  '/legislacao',
  '/legal',
  '/perfil',
  '/preferencias',
  '/logout',
];

export default function LegalGate({ children }) {
  const location = useLocation();
  const {
    user, userProfile, isAuthenticated, isLoadingAuth, isProfileComplete, updateUserProfile, signOut,
  } = useAuth();
  const [pending, setPending] = useState([]);
  const uid = user?.uid;
  const consented = hasConsent(userProfile);
  const mustCheck = Boolean(isAuthenticated && !isLoadingAuth && uid && isProfileComplete)
    && !LEGAL_ALLOWED_PATHS.some((p) => location.pathname.startsWith(p));

  useEffect(() => {
    if (!mustCheck) {
      setPending([]);
      return undefined;
    }
    let alive = true;
    (async () => {
      try {
        const types = await getPendingTypes(uid, MANDATORY_TERMS_FOR_SIGNUP);
        if (!alive) return;
        setPending(types);
        // Aceitou, mas a gravação do perfil falhou no cadastro: completa aqui.
        if (!types.length && !consented) await updateUserProfile({ lgpd_consent: true });
      } catch (e) {
        // Em caso de erro, NÃO bloqueia (false positive pior que não checar)
        logger.error('LegalGate: falhou ao buscar aceites', e);
      }
    })();
    return () => { alive = false; };
    // updateUserProfile muda a cada render do contexto; não é motivo para reler.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, mustCheck, consented]);

  async function handleAccept(acceptance) {
    await updateUserProfile(await acceptTerms(user, acceptance));
    setPending([]);
  }

  if (!pending.length) return children;
  const updated = consented ? {
    title: 'Termos foram atualizados',
    description: `Há ${plural(pending.length, 'documento legal', 'documentos legais')} aguardando seu aceite na versão atual. Por favor, leia e aceite para continuar usando a plataforma.`,
  } : {};
  // Bloqueia: só sai aceitando ou saindo da conta.
  return (
    <>
      {children}
      <TermsAcceptanceModal
        open
        onOpenChange={() => {}}
        onDecline={signOut}
        userDisplayName={userProfile?.full_name || user?.displayName || ''}
        types={pending}
        onAccept={handleAccept}
        {...updated}
      />
    </>
  );
}
