/** Quem administra um abrigo lê tudo no tema claro e no escuro, com as cores que o abrigo escolheu. */
import { expect, test } from '@playwright/test';
import { expectReadable } from './axe.mjs';
import { acceptTerms, signIn } from './people.mjs';

const PANEL = '/organizacoes/ninho-azul/admin';

test('as telas de quem tem conta são legíveis no claro e no escuro, e o sino funciona pelo teclado', async ({ page }) => {
  test.setTimeout(150_000);
  await signIn(page, 'cida');
  await page.goto(PANEL);
  await acceptTerms(page);

  const bell = page.getByRole('button', { name: /^Avisos/ });
  const settings = page.getByRole('link', { name: /Escolher o que também chega/ });
  await bell.focus();
  await page.keyboard.press('Enter');
  await expect(settings).toBeVisible();
  // Um Esc no exato instante em que a janela recebe o foco é ignorado pelo Radix:
  // ela só se registra na renderização seguinte. Aperta de novo, como uma pessoa faria.
  await expect(async () => {
    await page.keyboard.press('Escape');
    await expect(settings).toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  await expect(bell).toBeFocused();

  for (const path of [PANEL, `${PANEL}?tab=team`, `${PANEL}?tab=general`, '/organizacoes/ninho-azul', '/feed', '/radar', '/preferencias']) {
    await page.goto(path);
    await expectReadable(page);
  }
});
