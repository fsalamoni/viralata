/**
 * Destino interno para onde a pessoa volta depois de entrar, completar o
 * cadastro ou trocar de acesso. Aceita só caminhos deste site: o valor pode
 * vir da URL (`?redirect=`) e não pode levar a outro domínio.
 */
// eslint-disable-next-line no-control-regex
const INTERNAL_PATH = /^\/(?![/\\])[^\\\u0000-\u001f]*$/;
const LOOP_PATH = /^\/(login|onboarding|acesso)(?=[/?#]|$)/;

/** Aceita um caminho em texto ou o objeto `location` do react-router. */
export function safeInternalPath(value) {
  const path = value?.pathname
    ? `${value.pathname}${value.search || ''}${value.hash || ''}`
    : value;
  if (typeof path !== 'string') return null;
  return INTERNAL_PATH.test(path) && !LOOP_PATH.test(path) ? path : null;
}

/** Lê `state.from` e, na falta dele, `?redirect=` da localização atual. */
export function getReturnTo(location, fallback = '/feed') {
  const fromQuery = new URLSearchParams(location?.search || '').get('redirect');
  return safeInternalPath(location?.state?.from) || safeInternalPath(fromQuery) || fallback;
}
