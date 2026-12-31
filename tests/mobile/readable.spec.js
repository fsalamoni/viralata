/** Quem administra um abrigo lê tudo no tema claro e no escuro, com as cores do abrigo. */
import { expect, test } from '@playwright/test';
import { expectReadable } from './axe.mjs';
import { acceptTerms, signIn } from './people.mjs';

test('as telas de quem tem conta são legíveis no claro e no escuro', async ({ page }) => {
  test.setTimeout(150_000);
  await signIn(page, 'dona');
  await page.goto('/organizacoes/abrigo-sol/admin');
  await acceptTerms(page);
  for (const path of ['/organizacoes/abrigo-sol/admin', '/organizacoes/abrigo-sol/admin?tab=team', '/organizacoes/abrigo-sol/admin?tab=general', '/feed', '/meu-painel', '/radar', '/preferencias']) {
    await page.goto(path);
    await expectReadable(page);
  }
});

test('o sino abre pelo teclado, mostra os avisos e fecha com Esc', async ({ page }) => {
  await signIn(page, 'dona');
  await page.goto('/feed');
  await acceptTerms(page);
  const bell = page.getByRole('button', { name: /^Avisos/ });
  await bell.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('link', { name: /Escolher o que também chega/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: /Escolher o que também chega/ })).toHaveCount(0);
  await expect(bell).toBeFocused();
});
