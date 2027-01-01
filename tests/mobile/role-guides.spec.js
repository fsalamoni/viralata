/** Guia de cada função (`role_guides_v1`) e "ver como" da administração, no celular. Ninguém grava nada no banco. */
import { expect, test } from '@playwright/test';
import { expectReadable } from './axe.mjs';
import { signIn } from './people.mjs';

const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });

test.beforeEach(({ page }) => page.addInitScript(
  () => localStorage.setItem('cookie_consent', JSON.stringify({ version: '2026-07-10' })),
));

test('visitante abre o guia de uma função pelo link e troca para outra', async ({ page }) => {
  await page.goto('/ajuda?funcao=voluntario');
  await expect(page.getByRole('heading', { name: 'Como podemos ajudar?' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Escolha o abrigo' })).toBeVisible();
  await expectReadable(page);
  await shot(page, 'guia-voluntario');
  await page.getByRole('link', { name: 'Administrar um abrigo' }).or(page.getByRole('button', { name: 'Administrar um abrigo' })).click();
  await expect(page).toHaveURL(/funcao=abrigo$/);
  await expect(page.getByRole('heading', { name: 'Escolha o abrigo' })).toHaveCount(0);
});

test('os primeiros passos aparecem na entrada do painel e somem depois de dispensados', async ({ page }) => {
  await signIn(page, 'saulo');
  const intro = page.getByTestId('role-intro');
  await page.goto('/organizacoes/casa-ipe/admin?tab=finance');
  await expect(page.getByRole('heading', { name: 'Casa Ipê' })).toBeVisible();
  await expect(intro).toHaveCount(0);
  await page.goto('/organizacoes/casa-ipe/admin');
  await expect(intro).toBeVisible();
  await intro.getByRole('button', { name: 'Entendi' }).click();
  await expect(intro).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Casa Ipê' })).toBeVisible();
  await expect(intro).toHaveCount(0);
});

test('a administração vê o site como visitante e como adotante, e volta', async ({ page }) => {
  await signIn(page, 'zoe');
  const bar = page.getByTestId('view-as-bar');
  const choose = (name) => page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Ver o site como outra pessoa' })).toBeVisible();
  await shot(page, 'admin-ver-como');

  await choose('Visitante');
  await expect(bar).toContainText('Vendo como: Visitante.');
  await expect(page.getByRole('link', { name: 'Entrar' }).first()).toBeVisible();
  await expectReadable(page);
  await shot(page, 'ver-como-visitante');
  await bar.getByRole('button', { name: 'Voltar' }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(bar).toHaveCount(0);

  await choose('Adotante');
  await expect(bar).toContainText('Vendo como: Adotante.');
  await expect(page.getByRole('link', { name: 'Pets' }).first()).toBeVisible();
  await shot(page, 'ver-como-adotante');
  // A administração fica fechada enquanto se vê como outra pessoa.
  await page.goto('/admin/usuarios');
  await expect(page).not.toHaveURL(/\/admin/);
  await bar.getByRole('button', { name: 'Voltar' }).click();
  await expect(page.getByRole('heading', { name: 'Administração' })).toBeVisible();
});
