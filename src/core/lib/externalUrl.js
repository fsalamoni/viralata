/**
 * Devolve uma URL http(s) segura para `href`, ou '' quando o texto não é um
 * endereço (chave PIX, "javascript:…", frase). Sem esquema, vale https:
 * "www.ong.org" sozinho virava um link interno quebrado.
 * Baseado em fsalamoni/pickleball (externalUrl.js) e caocipp (linkValido).
 */
export function safeHttpUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw || raw.length > 1000 || /\s/.test(raw)) return '';
  const hasScheme = /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(raw);
  try {
    const url = new URL(hasScheme ? raw : `https://${raw}`);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
    // Sem esquema, só o que parece domínio: CPF e telefone também têm pontos.
    if (!hasScheme && !/\.[a-z]{2,}$/i.test(url.hostname)) return '';
    return url.href;
  } catch {
    return '';
  }
}

/**
 * Rede de segurança global: o React 18 não bloqueia `href="javascript:…"`
 * vindo do banco. Vale para todo <a> da plataforma, atual e futuro.
 */
export function blockScriptLinks(root = document) {
  const guard = (event) => {
    const link = event.target?.closest?.('a[href]');
    if (link && /^(javascript|vbscript|data):/i.test(link.protocol)) event.preventDefault();
  };
  root.addEventListener('click', guard, true);
  root.addEventListener('auxclick', guard, true);
}
