/**
 * O abrigo cuida de um pet pelo celular: acha na lista, registra a vacina (que
 * o público vê) e a consulta (que não vê), corrige o cadastro, tira da busca e
 * registra a adoção, que aparece no relatório.
 */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('o abrigo registra, corrige e tira o pet da busca', async ({ browser }) => {
  const gabi = await browser.newPage();
  await signIn(gabi, 'gabi');
  await gabi.goto('/organizacoes/abrigo-sol/admin?tab=operational:animals');
  await acceptTerms(gabi);
  await gabi.getByLabel('Buscar pets por qualquer informação').fill('nina');
  await gabi.getByRole('link', { name: 'Nina', exact: true }).click();
  await expect(gabi).toHaveURL(/\/pets\/nina$/);

  await gabi.getByRole('tab', { name: 'Saúde' }).click();
  await gabi.getByRole('button', { name: /^Registrar: vacina/ }).click();
  await gabi.getByLabel(/Vacina\/Produto/).fill('Antirrábica');
  await gabi.getByLabel(/^Aplicação/).fill('2026-01-10');
  await gabi.getByRole('button', { name: 'Salvar' }).click();
  await expect(gabi.getByTestId('records-health_records').getByText('Antirrábica')).toBeVisible();
  await gabi.getByRole('button', { name: /^Registrar: consulta/ }).click();
  await gabi.getByLabel(/^Motivo/).fill('Exame de rotina');
  await gabi.getByLabel(/^Data/).fill('2026-01-12');
  await gabi.getByRole('button', { name: 'Salvar' }).click();
  await expect(gabi.getByText('Exame de rotina')).toBeVisible();

  await gabi.getByRole('link', { name: 'Editar', exact: true }).click();
  await gabi.locator('#name').fill('Nina Rosa');
  await gabi.getByRole('button', { name: 'Salvar' }).last().click();
  await expect(gabi.getByRole('heading', { name: 'Nina Rosa', exact: true })).toBeVisible();

  const visitor = await browser.newPage();
  await visitor.goto('/pet/nina');
  await expect(visitor.getByText('Antirrábica').first()).toBeVisible();
  await expect(visitor.getByText('Exame de rotina')).toHaveCount(0);

  await gabi.getByRole('button', { name: 'Indisponível' }).click();
  await expect(gabi.getByText('Fora da busca, sem receber pedidos.')).toBeVisible();
  await visitor.goto('/feed');
  await expect(visitor.getByRole('link', { name: /Mel/ }).first()).toBeVisible();
  await expect(visitor.getByRole('link', { name: /Nina/ })).toHaveCount(0);

  await gabi.goto('/organizacoes/abrigo-sol/admin?tab=numbers');
  const adoptions = gabi.getByTestId('shelter-report').getByRole('listitem').filter({ hasText: /Adoções,/ });
  const before = Number((await adoptions.innerText()).match(/\d+/)[0]);
  await gabi.goto('/organizacoes/abrigo-sol/admin?tab=ops_adoptions');
  await gabi.getByRole('button', { name: 'Novo registro' }).click();
  await gabi.getByRole('combobox', { name: /Pet/ }).click();
  await gabi.getByRole('option', { name: /Nina Rosa/ }).click();
  await gabi.getByLabel(/^Adotante/).fill('Família Souza');
  await gabi.getByRole('button', { name: 'Salvar' }).click();
  await expect(gabi.getByText('Família Souza').first()).toBeVisible();
  await gabi.goto('/organizacoes/abrigo-sol/admin?tab=numbers');
  await expect(adoptions).toContainText(String(before + 1));
  await expect(gabi.getByText(/Faltam os dados/)).toHaveCount(0);
});
