/** Feira de adoção do começo ao fim e evento de comunidade na agenda pública. */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('marcar feira, escolher o animal pela foto e encerrar dizendo o destino', async ({ page }) => {
  await signIn(page, 'mia');
  await page.goto('/organizacoes/abrigo-sol/admin?tab=exhibitions');
  await acceptTerms(page);
  await page.getByRole('button', { name: 'Marcar feira' }).first().click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Nome da feira').fill('Feira da Praça');
  await form.getByLabel('Onde').fill('Praça XV, Centro, Porto Alegre');
  // Já começou, para poder encerrar; o fim é sugerido sozinho.
  await form.getByLabel('Começa').fill('2026-12-01T09:00');
  await expect(form.getByLabel('Termina')).toHaveValue('2026-12-01T14:00');
  await form.getByRole('button', { name: 'Marcar feira' }).click();
  await expect(page.getByRole('heading', { name: 'Feira da Praça' })).toBeVisible();

  await page.getByRole('button', { name: 'Escolher animais' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Nina/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Salvar/ }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Encerrar feira' }).click();
  const close = page.getByRole('dialog');
  await close.getByRole('combobox').first().click();
  await page.getByRole('option', { name: 'Voltou ao abrigo' }).click();
  await close.getByRole('button', { name: 'Encerrar feira' }).click();
  await expect(page.getByRole('button', { name: 'Corrigir destinos' })).toBeVisible();
});

test('evento marcado na comunidade aparece na agenda de todos', async ({ browser }) => {
  const gil = await browser.newPage();
  await signIn(gil, 'gil');
  await gil.goto('/comunidade/turma-sol?tab=eventos');
  await acceptTerms(gil);
  await gil.getByRole('button', { name: 'Marcar evento' }).first().click();
  const form = gil.getByRole('dialog');
  await form.getByLabel('Nome do evento').fill('Passeio com os cães');
  await form.getByLabel('Quando').fill('2030-05-04T10:00');
  await form.getByRole('button', { name: 'Marcar evento' }).click();
  await expect(gil.getByRole('heading', { name: 'Passeio com os cães' })).toBeVisible();

  const visitor = await browser.newPage();
  await visitor.goto('/eventos');
  await expect(visitor.getByRole('link', { name: /Passeio com os cães/ })).toBeVisible();
});
