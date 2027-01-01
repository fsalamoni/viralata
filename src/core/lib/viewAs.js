/**
 * "Ver como": a administração confere o site como visitante, adotante ou equipe.
 *
 * Só esconde: a conta continua a mesma e as rules não mudam, então nunca dá
 * acesso a nada. Vale na aba atual e troca com a página recarregada, para não
 * sobrar na tela o que foi buscado antes.
 *
 * ponytail: abrigo ou comunidade que a própria administração criou continua com
 * o botão de gestão em "adotante", porque o dono é reconhecido pelo cadastro do lugar.
 */
const KEY = 'viralata:view_as';

export const VIEW_AS = Object.freeze({
  visitante: { label: 'Visitante', hint: 'Sem conta' },
  adotante: { label: 'Adotante', hint: 'Conta que só adota, sem abrigo nem comunidade' },
  equipe: { label: 'Equipe', hint: 'Seus abrigos e comunidades, sem adoção e sem a administração' },
});

export function readViewAs() {
  try { const key = window.sessionStorage.getItem(KEY); return VIEW_AS[key] ? key : null; } catch { return null; }
}

export function setViewAs(key) {
  if (key) window.sessionStorage.setItem(KEY, key);
  else window.sessionStorage.removeItem(KEY);
  window.location.assign(key ? '/' : '/admin');
}

/** O contexto de quem entrou, visto como `key`. Quem não administra a plataforma recebe o próprio, sem mudança. */
export function applyViewAs(auth, key) {
  if (!key || !auth.isPlatformAdmin) return auth;
  const base = { ...auth, isPlatformAdmin: false, viewAs: key };
  if (key === 'visitante') return { ...base, user: null, userProfile: null, isAuthenticated: false, isProfileComplete: false };
  return { ...base, userProfile: { ...auth.userProfile, role: 'user', adoption_enabled: key === 'adotante' } };
}
