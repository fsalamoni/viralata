/**
 * Denúncias: a pessoa denuncia um anúncio e um caso de maus-tratos, fica com o
 * documento, a administração resolve e a pessoa vê o andamento.
 */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('denunciar, a administração resolver e acompanhar', async ({ browser }) => {
  const max = await browser.newPage();
  await signIn(max, 'max');
  await max.goto('/pet/mel');
  await acceptTerms(max);
  await max.getByTestId('report-button').first().click();
  const dialog = max.getByRole('dialog', { name: 'Denunciar' });
  await dialog.getByLabel('Golpe ou fraude').check();
  await dialog.getByRole('button', { name: 'Enviar denúncia' }).click();
  await expect(max.getByText('Denúncia enviada. A administração vai analisar.')).toBeVisible();

  await max.goto('/denuncias/nova');
  await expect(max.getByRole('link', { name: /Polícia Militar.*190/ })).toHaveAttribute('href', 'tel:190');
  await max.getByRole('button', { name: 'Enviar denúncia' }).click();
  await expect(max.getByText('Conte o que aconteceu.')).toBeVisible();
  await max.getByLabel(/^O que aconteceu/).fill('Cachorro amarrado no sol, sem água.');
  await max.getByLabel('Onde foi?').fill('Rua das Acácias, 120');
  await max.getByRole('button', { name: 'Enviar denúncia' }).click();
  await expect(max.getByRole('heading', { name: 'Denúncia enviada' })).toBeInViewport();
  const paper = max.getByTestId('report-document');
  await expect(paper).toContainText('Rua das Acácias, 120');
  const code = (await paper.innerText()).match(/Código: (\w{8})/)[1];

  const zoe = await browser.newPage();
  await signIn(zoe, 'zoe');
  await zoe.goto('/admin/denuncias');
  await zoe.getByRole('button', { name: 'Só os essenciais' }).click();
  await expect(zoe.getByRole('listitem').filter({ hasText: 'Anúncio de Mel' })).toContainText('Golpe ou fraude');
  const report = zoe.getByRole('listitem').filter({ hasText: code });
  await expect(report).toContainText('Cachorro amarrado no sol');
  await report.getByRole('button', { name: 'Marcar como resolvida' }).click();
  await expect(report).toHaveCount(0);

  await max.goto('/denuncias/nova');
  await expect(max.getByRole('link', { name: /Maus-tratos.*Resolvida/ })).toBeVisible();
  await expect(max.getByRole('link', { name: /Anúncio de Mel.*Em análise/ })).toBeVisible();
});
