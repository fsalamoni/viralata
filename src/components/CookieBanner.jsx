/**
 * @fileoverview Aviso de cookies da primeira visita (LGPD, art. 7º, I).
 *
 * A escolha fica em `localStorage.cookie_consent` e o aviso volta quando a
 * versão do consentimento muda. Não bloqueia a página. Atrás da chave
 * `SHELTER_LEGAL_TERMS_V1`.
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useFeatureFlag } from '@/core/lib/FeatureFlagsContext';
import { useAuth } from '@/core/lib/FirebaseAuthContext';
import { createAuditLog } from '@/core/services/auditService';
import { SHELTER_FEATURE_FLAG } from '@/modules/shelter/domain/constants';
import {
  CONSENT_VERSION,
  buildConsentRecord,
} from '@/modules/shelter/domain/legal/texts/cookies';

const STORAGE_KEY = 'cookie_consent';

function hasDecided() {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY))?.version === CONSENT_VERSION;
  } catch {
    return false;
  }
}

export function CookieBanner() {
  const enabled = useFeatureFlag(SHELTER_FEATURE_FLAG.SHELTER_LEGAL_TERMS_V1);
  const { user } = useAuth();
  const [decided, setDecided] = useState(hasDecided);

  if (!enabled || decided) return null;

  const decide = (accepted) => {
    const record = buildConsentRecord(accepted, navigator.userAgent);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Armazenamento cheio ou bloqueado: vale só para esta visita.
    }
    setDecided(true);
    // TASK-106: prova do consentimento de quem tem conta (LGPD, art. 8º, § 2º).
    if (user?.uid) {
      createAuditLog({
        action: 'cookie_consent_recorded',
        actor: { uid: user.uid, email: user.email },
        details: {
          consent: record.consent,
          version: record.version,
          categories: record.categories,
        },
      }).catch(() => {});
    }
  };

  return (
    <section
      aria-label="Aviso de cookies"
      className="fixed inset-x-0 bottom-[var(--bottom-tab-bar-height,0px)] z-50 px-3 pb-3 sm:px-4 sm:pb-4"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-lg sm:flex-row sm:items-center">
        <p className="flex-1 text-sm text-muted-foreground">
          <strong className="font-semibold text-foreground">Esta plataforma usa cookies.</strong>{' '}
          Usamos cookies essenciais para você navegar. Não usamos cookies de marketing ou
          analytics no momento. Leia a{' '}
          <Link to="/legal/cookies" className="font-medium text-primary underline-offset-2 hover:underline">
            Política de Cookies
          </Link>{' '}
          e a{' '}
          <Link to="/legal/politica-de-privacidade" className="font-medium text-primary underline-offset-2 hover:underline">
            Política de Privacidade
          </Link>.
        </p>
        <div className="flex flex-wrap gap-2 sm:flex-nowrap">
          <Button type="button" variant="outline" className="flex-1" onClick={() => decide(false)}>
            Só os essenciais
          </Button>
          <Button type="button" className="flex-1" onClick={() => decide(true)}>
            Aceitar
          </Button>
        </div>
      </div>
    </section>
  );
}
