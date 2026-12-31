import { analyticsPromise } from '@/core/config/firebase';
import { logger } from '@/core/lib/logger';

export function recordPageView(pathname) {
  const pagePath = sanitizePath(pathname);

  void analyticsPromise
    .then(async (analytics) => {
      if (!analytics) return;
      const { logEvent } = await import('firebase/analytics');
      logEvent(analytics, 'page_view', {
        page_path: pagePath,
        page_title: typeof document === 'undefined' ? 'Viralata' : document.title,
      });
    })
    .catch((error) => logger.debug('page_view telemetry skipped:', error));
}

export function recordClientError(error, context = {}) {
  logger.error(context.source || 'Client error', error, context.info || '');

  void analyticsPromise
    .then(async (analytics) => {
      if (!analytics) return;
      const { logEvent } = await import('firebase/analytics');
      logEvent(analytics, 'exception', {
        description: summarizeError(error, context),
        fatal: context.fatal === true,
      });
    })
    .catch((telemetryError) => logger.debug('exception telemetry skipped:', telemetryError));
}

function sanitizePath(pathname = '/') {
  return pathname
    .replace(/\/boloes\/[^/]+/g, '/boloes/:poolId')
    .replace(/\/[A-Za-z0-9_-]{20,}(?=\/|$)/g, '/:id');
}

function summarizeError(error, context) {
  const source = context.source || 'client_error';
  const name = error?.name || 'Error';
  return `${source}:${name}`.slice(0, 100);
}
