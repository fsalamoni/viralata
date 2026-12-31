export const PROJECT = 'demo-viralata';
export const API_KEY = 'demo';

export const PEOPLE = {
  ana: { email: 'ana@example.org', name: 'Ana Lima' },
  dona: { email: 'dona@example.org', name: 'Dona Sol' },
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
