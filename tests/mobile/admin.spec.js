/** Painel da administração: achar qualquer coisa pela busca e ver tudo o que está ligado a uma pessoa ou lugar. */
import { expect, test } from '@playwright/test';
import { expectReadable } from './axe.mjs';
import { signIn } from './people.mjs';

const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
const noSideScroll = async (page) => expect(await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
)).toBeLessThanOrEqual(1);

test('a administração busca uma pessoa e passa por abrigo e comunidade sem sair das fichas', async ({ page }) => {
  await signIn(page, 'zoe');
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Só os essenciais' }).click();
  await expect(page.getByRole('heading', { name: 'Para resolver' })).toBeVisible();
  await expectReadable(page);
  await noSideScroll(page);
  await shot(page, 'admin-inicio');

  const search = page.getByRole('searchbox', { name: 'Buscar na administração' });
  await search.fill('ravi');
  await shot(page, 'admin-busca');
  await expect(page.getByText('ravi@example.org')).toHaveCount(0);
  await page.getByRole('link', { name: /Ravi Costa/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ravi Costa' })).toBeVisible();
  await expect(page.getByText('Responsável pelo abrigo, pode tudo')).toBeVisible();
  await expect(page.getByText('Não foi possível carregar', { exact: false })).toHaveCount(0);
  await expectReadable(page);
  await noSideScroll(page);
  await shot(page, 'admin-pessoa');

  await page.getByRole('link', { name: /Patas do Rio/ }).click();
  await expect(page).toHaveURL(/admin\/organizacoes\/patas-rio$/);
  await expect(page.getByRole('link', { name: /Ravi Costa.*pode tudo/ })).toBeVisible();
  await expectReadable(page);
  await noSideScroll(page);
  await shot(page, 'admin-abrigo');
  await page.getByRole('link', { name: /Ravi Costa/ }).click();
  await page.getByRole('link', { name: /Vizinhos do Rio/ }).click();
  await expect(page.getByRole('link', { name: /Ravi Costa.*Criou a comunidade/ })).toBeVisible();
  await expectReadable(page);

  await page.goto('/admin');
  await search.fill('pix');
  await page.getByRole('link', { name: /PIX com QR Code/ }).click();
  await expect(page.getByRole('switch', { name: 'PIX com QR Code' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Buscar recurso' }).fill('');
  await expect(page.getByRole('heading', { name: 'Ferramentas dos abrigos' })).toBeVisible();
  await expectReadable(page);
});
