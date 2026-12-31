/**
 * O abrigo cuida de um pet pelo celular: acha na lista, registra a vacina (que
 * o público vê) e a consulta (que não vê), corrige o cadastro e tira da busca.
 */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('o abrigo registra, corrige e tira o pet da busca', async ({ browser }) => {
  const caio = await browser.newPage();
  await signIn(caio, 'caio');
  await caio.goto('/organizacoes/abrigo-sol/admin?tab=operational:animals');
  await acceptTerms(caio);
  await caio.getByLabel('Buscar pets por qualquer informação').fill('nina');
  await caio.getByRole('link', { name: 'Nina', exact: true }).click();
  await expect(caio).toHaveURL(/\/pets\/nina$/);

  await caio.getByRole('tab', { name: 'Saúde' }).click();
  await caio.getByRole('button', { name: /^Registrar: vacina/ }).click();
  await caio.getByLabel(/Vacina\/Produto/).fill('Antirrábica');
  await caio.getByLabel(/^Aplicação/).fill('2026-01-10');
  await caio.getByRole('button', { name: 'Salvar' }).click();
  await expect(caio.getByTestId('records-health_records').getByText('Antirrábica')).toBeVisible();
  await caio.getByRole('button', { name: /^Registrar: consulta/ }).click();
  await caio.getByLabel(/^Motivo/).fill('Exame de rotina');
  await caio.getByLabel(/^Data/).fill('2026-01-12');
  await caio.getByRole('button', { name: 'Salvar' }).click();
  await expect(caio.getByText('Exame de rotina')).toBeVisible();

  await caio.getByRole('link', { name: 'Editar', exact: true }).click();
  await caio.locator('#name').fill('Nina Rosa');
  await caio.getByRole('button', { name: 'Salvar' }).last().click();
  await expect(caio.getByRole('heading', { name: 'Nina Rosa', exact: true })).toBeVisible();

  const visitor = await browser.newPage();
  await visitor.goto('/pet/nina');
  await expect(visitor.getByText('Antirrábica').first()).toBeVisible();
  await expect(visitor.getByText('Exame de rotina')).toHaveCount(0);

  await caio.getByRole('button', { name: 'Indisponível' }).click();
  await expect(caio.getByText('Fora da busca, sem receber pedidos.')).toBeVisible();
  await visitor.goto('/feed');
  await expect(visitor.getByRole('link', { name: /Mel/ }).first()).toBeVisible();
  await expect(visitor.getByRole('link', { name: /Nina/ })).toHaveCount(0);
});

test('o menu do topo cabe na tela de quem doa', async ({ page }) => {
  await signIn(page, 'bia');
  await page.goto('/meus-pets');
  await acceptTerms(page);
  await expect(page.getByRole('button', { name: 'Abrir menu de navegação' })).toBeInViewport({ ratio: 1 });
});
