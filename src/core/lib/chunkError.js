const CHUNK_PATTERNS = [
  'failed to fetch dynamically imported module',
  'error loading dynamically imported module',
  'importing a module script failed',
  'failed to load module script',
  'unable to preload css',
];

/**
 * O erro é de um pedaço de código que não existe mais (deploy novo com a aba
 * velha aberta) e não um defeito de programação? Portado de
 * fsalamoni/pickleball (src/core/domain/errorRecovery.js).
 */
export function isChunkLoadError(error) {
  if (!error) return false;
  if (String(error.name || '').toLowerCase() === 'chunkloaderror') return true;
  const message = String(error.message || error).toLowerCase();
  return CHUNK_PATTERNS.some((p) => message.includes(p));
}
