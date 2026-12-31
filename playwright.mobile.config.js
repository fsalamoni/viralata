/**
 * Caminhos principais no celular, contra os emuladores do Firebase.
 *   npm run test:mobile
 */
import { defineConfig, devices } from '@playwright/test';

const PORT = 4175;
const env = {
  VITE_FIREBASE_API_KEY: 'demo',
  VITE_FIREBASE_AUTH_DOMAIN: 'localhost',
  VITE_FIREBASE_PROJECT_ID: 'demo-viralata',
  VITE_FIREBASE_STORAGE_BUCKET: 'demo-viralata.appspot.com',
  VITE_FIREBASE_APP_ID: '1:1:web:1',
  VITE_FIREBASE_USE_EMULATORS: 'true',
  VITE_PWA_ENABLED: 'false',
};

export default defineConfig({
  testDir: './tests/mobile',
  globalSetup: './tests/mobile/setup.mjs',
  timeout: 60_000,
  expect: { timeout: 20_000 },
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: 0, // o banco de teste guarda o que a primeira tentativa gravou
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    ...devices['Pixel 5'],
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    ...(process.env.PW_CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } } : {}),
  },
  webServer: {
    // Pasta própria: nunca publicar um build que aponta para o emulador.
    command: `npx vite build --outDir node_modules/.mobile-dist --emptyOutDir && npx vite preview --outDir node_modules/.mobile-dist --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    env,
    timeout: 180_000,
  },
});
