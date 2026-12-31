/**
 * @fileoverview Registro de erros (TASK-176).
 *
 * Com `VITE_SENTRY_DSN` no ambiente, os erros vão para o Sentry, baixado sob
 * demanda. Sem ele, ficam no console do navegador.
 */

let initialized = false;
let sentryAvailable = false;
let Sentry = null;

async function tryLoadSentry() {
  try {
    // Import dinâmico estático: o Vite gera um chunk separado que só é
    // baixado quando há DSN (TASK-951). Sem DSN, nada do Sentry entra no
    // caminho crítico.
    Sentry = await import('@sentry/react');
    sentryAvailable = true;
    return true;
  } catch {
    // Sentry não disponível
  }
  return false;
}

/**
 * Inicializa o tracker. Chame 1x no main.jsx.
 *
 * @param {object} config
 * @param {string} [config.dsn] — Sentry DSN
 * @param {string} [config.environment='production']
 * @param {number} [config.sampleRate=0.1] — 0..1
 * @param {boolean} [config.enableInDev=false]
 */
export async function initErrorTracker(config = {}) {
  if (initialized) return;
  initialized = true;

  const dsn = config.dsn || import.meta.env?.VITE_SENTRY_DSN;
  const env = config.environment || import.meta.env?.MODE || 'production';
  const sampleRate = config.sampleRate ?? 0.1;
  const enableInDev = config.enableInDev ?? false;

  if (!dsn) {
    return; // sem DSN: não carrega o Sentry
  }
  if (env === 'development' && !enableInDev) {
    return;
  }

  const loaded = await tryLoadSentry();
  if (loaded && Sentry) {
    Sentry.init({
      dsn,
      environment: env,
      // release = SHA do deploy (VITE_RELEASE no CI) para correlacionar erro ↔ bundle
      release: import.meta.env?.VITE_RELEASE || undefined,
      sampleRate,
      tracesSampleRate: sampleRate,
      sendDefaultPii: false, // LGPD: sem IP/cookies/headers por default
      beforeSend(event) {
        // Filtra erros conhecidos (ex: ResizeObserver loop)
        if (event.exception?.values?.[0]?.value?.includes('ResizeObserver')) {
          return null;
        }
        return event;
      },
    });
  }
}

/**
 * Captura um erro. Sempre loga; envia pra Sentry se disponível.
 *
 * @param {Error|string} error
 * @param {object} [context]
 */
export function captureError(error, context = {}) {
  // Sempre loga
   
  console.error('[errorTracker]', error, context);

  if (sentryAvailable && Sentry) {
    Sentry.captureException(error, { extra: context });
  }
}
