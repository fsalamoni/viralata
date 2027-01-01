/**
 * Cada página aberta por cada função, no celular e no computador: abre sem erro,
 * tem título, não rola para o lado e não mostra o que é de outra função.
 * Ninguém grava nada aqui. Página nova entra na lista de quem a usa.
 */
import { expect, test } from '@playwright/test';
import { signIn } from './people.mjs';

test.describe.configure({ mode: 'parallel' });

const CONSENT = '2026-07-10'; // a mesma de legal/texts/cookies.js
const PUBLIC = [
  '/', '/feed', '/pet/mel', '/organizacoes', '/organizacoes/abrigo-sol', '/organizacoes/abrigo-sol/ouvidoria', '/comunidade', '/comunidade/turma-sol',
  '/eventos', '/mural', '/voluntarios', '/voluntarios/termo', '/lares-temporarios', '/mercado', '/busca', '/ajuda', '/legislacao',
  '/politica-privacidade', '/termos', '/pagina-que-nao-existe',
];
const MINE = [
  '/perfil', '/meus-pets', '/pets/new', '/chat', '/meus-pedidos', '/preferencias', '/acesso', '/onboarding?edit=1', '/denuncias/nova',
  '/voluntarios/seja', '/perfil/voluntario', '/entrar/abrigo', '/entrar/comunidade', '/organizacoes/criar', '/comunidade/criar', '/meu-painel',
];
const PANEL = '/organizacoes/casa-ipe/admin';
const TABS = [
  'overview', 'animals', 'applications', 'ops_medications', 'ops_vet_visits', 'ops_treatments', 'ops_health_records', 'ops_care_log', 'ops_adoptions',
  'ops_devolutions', 'numbers', 'tasks', 'team', 'roster', 'participations', 'foster', 'operations', 'feed', 'chat', 'exhibitions', 'events',
  'announcements', 'ombud', 'store', 'donations', 'finance', 'godparents', 'sponsors', 'general', 'documents', 'certificates',
];
const COMMUNITY = '/comunidade/roda-ipe/gestao';
const ADMIN = [
  '', '/pets', '/denuncias', '/usuarios', '/organizacoes', '/organizacoes/abrigo-sol', '/comunidades', '/comunidades/turma-sol', '/metricas', '/auditoria',
  '/aparencia', '/funcoes', '/acessos', '/notificacoes', '/configuracoes', '/flags', '/mock-data', '/parceiros',
].map((path) => `/admin${path}`);
const GUIDES = ['adotar', 'doar', 'voluntario', 'equipe', 'abrigo', 'comunidade', 'comunidade-gestao'].map((id) => `/ajuda?funcao=${id}`);

const ROLES = [
  { role: 'visitante', pages: [...PUBLIC, '/login', ...GUIDES] },
  { role: 'adotante', who: 'alba', pages: [...PUBLIC, ...MINE, '/radar', '/quero-adotar/mel'] },
  // Conta sem adoção, com uma só tarefa no abrigo.
  { role: 'equipe', who: 'saulo', pages: [...PUBLIC.slice(2), ...MINE, `${PANEL}?tab=overview`, `${PANEL}?tab=tasks`, `${PANEL}?tab=finance`], adopts: false },
  {
    role: 'gestão',
    who: 'rosa',
    pages: [...TABS.map((tab) => `${PANEL}?tab=${tab}`), '/organizacoes/casa-ipe/eventos', ...['', '?tab=eventos', '?tab=convites', '?tab=dados'].map((q) => COMMUNITY + q),
      '/organizacoes/casa-ipe', '/comunidade/roda-ipe', '/perfil', '/perfil/voluntario', '/ajuda'],
  },
  { role: 'plataforma', who: 'zoe', pages: ADMIN },
];
const SCREENS = [['celular', null], ['computador', { viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 }]];

for (const [screen, options] of SCREENS) {
  for (const { role, who, pages, adopts = true } of ROLES) {
    test(`${role} no ${screen}`, async ({ browser }) => {
      test.setTimeout(pages.length * 12_000);
      const context = await browser.newContext(options || {});
      await context.addInitScript((version) => localStorage.setItem('cookie_consent', JSON.stringify({ version })), CONSENT);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      if (who) await signIn(page, who);

      const problems = [];
      for (const path of pages) {
        await page.goto(path);
        const title = page.locator('h1').first();
        const note = (what) => problems.push(`${path}: ${what}`);
        await title.waitFor({ timeout: 15_000 }).catch(() => note('sem título'));
        await expect(page.locator('[aria-busy="true"], .animate-pulse')).toHaveCount(0, { timeout: 10_000 }).catch(() => note('não terminou de carregar'));
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (extra > 1) note(`rola ${extra}px para o lado`);
        // Link direto que termina em outra página. Só a inicial leva cada um ao seu lugar.
        const landed = new URL(page.url()).pathname;
        if (path !== '/' && landed !== path.split('?')[0]) note(`foi parar em ${landed}`);
        const text = await page.locator('body').innerText();
        const bad = text.match(/Algo deu errado|Não foi possível carregar[^\n]*|undefined|\[object Object\]|NaN/);
        if (bad) note(bad[0]);
        if (!adopts && (await page.getByRole('button', { name: /Quero adotar$|^Guardar nos favoritos|Curtir/ }).count())) note('mostra botão de adotar');
        if (errors.length) note(errors.splice(0).join(' | '));
        if (process.env.SHOTS) {
          const name = `${role}-${screen}-${path.replace(/[^a-z0-9]+/gi, '_')}`.replace(/_$/, '');
          await page.screenshot({ path: `${process.env.SHOTS}/every/${name}.png`, fullPage: true });
        }
      }
      expect(problems).toEqual([]);
      await context.close();
    });
  }
}
