import { expect } from '@playwright/test';

export const PROJECT = 'demo-viralata';
export const API_KEY = 'demo';

/** Cada teste usa a sua conta: aceitar os termos só acontece uma vez por pessoa. */
export const PEOPLE = {
  ana: { email: 'ana@example.org', name: 'Ana Lima' },
  dona: { email: 'dona@example.org', name: 'Dona Sol' },
  bia: { email: 'bia@example.org', name: 'Bia Costa' },
  caio: { email: 'caio@example.org', name: 'Caio Reis' },
  leo: { email: 'leo@example.org', name: 'Leo Prado' },
  rui: { email: 'rui@example.org', name: 'Rui Alves' },
  gabi: { email: 'gabi@example.org', name: 'Gabi Melo' },
  iva: { email: 'iva@example.org', name: 'Iva Nunes' },
  nara: { email: 'nara@example.org', name: 'Nara Pinto' },
  teo: { email: 'teo@example.org', name: 'Teo Dias' },
  lia: { email: 'lia@example.org', name: 'Lia Rocha' },
  max: { email: 'max@example.org', name: 'Max Viana' },
  duda: { email: 'duda@example.org', name: 'Duda Paz' },
  ivo: { email: 'ivo@example.org', name: 'Ivo Serra' },
  noa: { email: 'noa@example.org', name: 'Noa Luz' },
  bel: { email: 'bel@example.org', name: 'Bel Mota' },
  mia: { email: 'mia@example.org', name: 'Mia Torres' },
  gil: { email: 'gil@example.org', name: 'Gil Ramos' },
  rita: { email: 'rita@example.org', name: 'Rita Vaz' },
  tito: { email: 'tito@example.org', name: 'Tito Leal' },
  pia: { email: 'pia@example.org', name: 'Pia Brum' },
  vera: { email: 'vera@example.org', name: 'Vera Luna' },
  hugo: { email: 'hugo@example.org', name: 'Hugo Lins' },
  lena: { email: 'lena@example.org', name: 'Lena Cruz' },
  otto: { email: 'otto@example.org', name: 'Otto Braga' },
  edu: { email: 'edu@example.org', name: 'Edu Mello' },
  ugo: { email: 'ugo@example.org', name: 'Ugo Bento' },
  fabi: { email: 'fabi@example.org', name: 'Fabi Lobo' },
  cida: { email: 'cida@example.org', name: 'Cida Neves' },
  tara: { email: 'tara@example.org', name: 'Tara Gomes' },
  ian: { email: 'ian@example.org', name: 'Ian Freitas' },
  olga: { email: 'olga@example.org', name: 'Olga Prado' },
  ravi: { email: 'ravi@example.org', name: 'Ravi Costa' },
  davi: { email: 'davi@example.org', name: 'Davi Mota' },
  cleo: { email: 'cleo@example.org', name: 'Cleo Assis' },
  beto: { email: 'beto@example.org', name: 'Beto Nery' },
  // Só olham: `every-page.spec.js` abre todas as páginas com cada uma.
  alba: { email: 'alba@example.org', name: 'Alba Reis' },
  saulo: { email: 'saulo@example.org', name: 'Saulo Pires' },
  rosa: { email: 'rosa@example.org', name: 'Rosa Telles' },
  // Conta recém-criada: ainda não respondeu nada.
  nina: { email: 'nina@example.org', name: 'Nina Sá', fresh: true },
  // Administra a plataforma: o e-mail é trocado no setup pelo que o app reconhece.
  zoe: { email: 'zoe@example.org', name: 'Zoe Faria', role: 'platform_admin' },
};

/** Entra na conta sem o popup do Google: grava a sessão onde o Firebase Auth a procura. */
export async function signIn(page, who) {
  const s = JSON.parse(process.env.MOBILE_SESSIONS)[who];
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
    `firebase:authUser:${API_KEY}:[DEFAULT]`,
    JSON.stringify({
      uid: s.localId, email: s.email, displayName: s.displayName, emailVerified: true, isAnonymous: false, providerData: [],
      stsTokenManager: { refreshToken: s.refreshToken, accessToken: s.idToken, expirationTime: Date.now() + 3500000 },
      createdAt: '1', lastLoginAt: '1', apiKey: API_KEY, appName: '[DEFAULT]',
    }),
  ]);
}

/** Primeiro acesso: aceita os termos pendentes e dispensa o aviso de cookies. */
export async function acceptTerms(page) {
  const dialog = page.getByRole('dialog', { name: 'Termos foram atualizados' });
  await expect(dialog).toBeVisible();
  // 3 termos, 3 caixas cada. Sem .all(): ele não espera, e o diálogo pisca enquanto a página carrega.
  for (let i = 0; i < 9; i += 1) await dialog.getByRole('checkbox').nth(i).check();
  await dialog.getByRole('button', { name: 'Continuar' }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Só os essenciais' }).click();
}
