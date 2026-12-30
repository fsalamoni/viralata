import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { registerPwa } from '@core/pwa/registerPwa';
import { nukeAllCaches } from '@core/pwa/cleanupStaleCaches';
import './index.css';
import { initErrorTracker } from '@/core/services/errorTracker';
import { recordClientError } from '@/core/services/observabilityService';
import { captureError } from '@/core/services/errorTracker';
import { blockScriptLinks } from '@/core/lib/externalUrl';

initErrorTracker().catch(() => {});
blockScriptLinks();

// HOTFIX-003: limpar caches stale ANTES de qualquer coisa. Idempotente.
// Se o user tem PWA cacheado de versão bugada (sw-v5.js = index.html
// fantasma), o cleanup acontece silenciosamente e o app carrega fresh.
// HOTFIX-005: opção NUCLEAR. Detecta SW legacy (public/sw.js v5) e
// forç nuke + reload automático. Resolve o ciclo vicioso onde o SW
// antigo assume controle via skipWaiting e serve cache stale
// antes do sw-v8. Set sessionStorage flag pra evitar loop infinito.
(async () => {
  if (typeof window === 'undefined') return;
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      const hasLegacy = regs.some((r) => {
        const url = r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || '';
        return url.endsWith('/sw.js') || /\/sw-v[0-5]\.js$/.test(url);
      });
      if (hasLegacy && !sessionStorage.getItem('hotfix-005-reload')) {
        // eslint-disable-next-line no-console
        console.warn('[HOTFIX-005] Legacy SW detected, performing nuclear reset...');
        await nukeAllCaches();
        sessionStorage.setItem('hotfix-005-reload', '1');
        window.location.reload();
        return;
      }
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('[HOTFIX-005] detection failed:', e);
  }
})();

// ─── Global error handlers — capturam erros fora do tree React ──────────────────
// window.onerror: exceções síncronas não capturadas por ErrorBoundary.
window.addEventListener('error', (event) => {
  const { message, filename, lineno, colno, error } = event;
  // Ignorar erros de recursos externos (favicon, fonts, etc.) — são ruído.
  if (filename && !filename.includes(window.location.origin)) return;
  recordClientError(error || new Error(message), {
    source: 'window:error',
    filename,
    lineno,
    colno,
    fatal: false,
  });
  captureError(error || new Error(message), {
    source: 'window:error',
    filename,
    lineno,
    colno,
    fatal: false,
  });
});

// window.addEventListener('unhandledrejection'): Promises rejeitadas sem .catch().
window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  // Rejeições com Error object (não string/primitivo) são erros reais.
  if (reason instanceof Error) {
    recordClientError(reason, { source: 'unhandledrejection', fatal: false });
    captureError(reason, { source: 'unhandledrejection', fatal: false });
  } else if (reason != null) {
    // primitives — log but don't full-error-track (framework-level rejections).
    // eslint-disable-next-line no-console
    console.warn('[unhandledrejection]', reason);
  }
  // Prevent default browser behavior (don't show console error).
  event.preventDefault();
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);

// Registro do PWA (no-op quando VITE_PWA_ENABLED !== 'true').
registerPwa();
