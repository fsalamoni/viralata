/**
 * Caminhos principais no celular, com as regras reais do banco (emulador):
 * a família pede para adotar e o abrigo recebe o pedido.
 */
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { signIn } from './people.mjs';

const PUBLIC_PAGES = ['/', '/feed', '/pet/mel', '/organizacoes', '/organizacoes/abrigo-sol', '/comunidade', '/voluntarios', '/login'];

for (const path of PUBLIC_PAGES) {
  test(`sem conta: ${path} abre, cabe na tela e é acessível`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect(page.getByText('Algo deu errado')).toHaveCount(0);
    // Percorre a página: parte dela só aparece ao rolar, com animação.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        window.scrollTo(0, y);
        await new Promise((done) => { setTimeout(done, 60); });
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'a página rola para o lado').toBeLessThanOrEqual(1);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = violations.filter((v) => ['critical', 'serious'].includes(v.impact))
      .map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    expect(serious).toEqual([]);
  });
}

test('sem conta: do feed ao pet, e pedir adoção leva para a entrada', async ({ page }) => {
  await page.goto('/feed');
  await page.getByRole('link', { name: /Mel/ }).first().click();
  await expect(page).toHaveURL(/\/pets?\/mel/);
  await page.goto('/quero-adotar/mel');
  await expect(page).toHaveURL(/\/login/);
});

/** Primeiro acesso: aceita os termos pendentes e dispensa o aviso de cookies. */
async function acceptTerms(page) {
  const dialog = page.getByRole('dialog', { name: 'Termos foram atualizados' });
  await expect(dialog).toBeVisible();
  // 3 termos, 3 caixas cada. Sem .all(): ele não espera, e o diálogo pisca enquanto a página carrega.
  for (let i = 0; i < 9; i += 1) await dialog.getByRole('checkbox').nth(i).check();
  await dialog.getByRole('button', { name: 'Continuar' }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Recusar não essenciais' }).click();
}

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
