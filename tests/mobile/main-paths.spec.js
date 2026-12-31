/**
 * Caminhos principais no celular, com as regras reais do banco (emulador):
 * a família pede para adotar e o abrigo recebe o pedido.
 */
import { expect, test } from '@playwright/test';
import { expectReadable } from './axe.mjs';
import { acceptTerms, signIn } from './people.mjs';

const PUBLIC_PAGES = ['/', '/feed', '/pet/mel', '/organizacoes', '/organizacoes/abrigo-sol', '/comunidade', '/voluntarios', '/login'];

for (const path of PUBLIC_PAGES) {
  test(`sem conta: ${path} abre, cabe na tela e é acessível`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(page.getByText('Algo deu errado')).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'a página rola para o lado').toBeLessThanOrEqual(1);
    await expectReadable(page);
  });
}

test('sem conta: do feed ao pet, e pedir adoção leva para a entrada', async ({ page }) => {
  await page.goto('/feed');
  await page.getByRole('link', { name: /Mel/ }).first().click();
  await expect(page).toHaveURL(/\/pets?\/mel/);
  await page.goto('/quero-adotar/mel');
  await expect(page).toHaveURL(/\/login/);
});

test('a família pede para adotar e o abrigo vê o pedido', async ({ browser }) => {
  const ana = await browser.newPage();
  await signIn(ana, 'ana');
  await ana.goto('/quero-adotar/mel');
  await acceptTerms(ana);
  await ana.locator('input[name="housing"]').first().check({ force: true });
  await ana.locator('#reason_to_adopt').fill('Temos quintal e tempo para cuidar da Mel.');
  await ana.getByRole('button', { name: 'Continuar' }).click();
  await ana.getByRole('button', { name: 'Ir para o fim do termo' }).click();
  await ana.locator('#accept-terms').click();
  await ana.locator('#signature').fill('Ana Lima');
  await ana.getByRole('button', { name: 'Enviar pedido' }).click();
  await expect(ana.getByRole('heading', { name: 'Pedido enviado' })).toBeVisible();
  await ana.getByRole('link', { name: 'Acompanhar meu pedido' }).click();
  await expect(ana).toHaveURL(/\/adocoes\/abrigo-sol\//);
  await expect(ana.getByRole('heading', { name: /Mel/ }).first()).toBeVisible();

  const dona = await browser.newPage();
  await signIn(dona, 'dona');
  await dona.goto('/organizacoes/abrigo-sol/admin?tab=operational:applications');
  await acceptTerms(dona);
  await expect(dona.getByText('Ana Lima').first()).toBeVisible();
});
