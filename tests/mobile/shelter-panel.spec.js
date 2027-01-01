/**
 * Quem cuida só do dinheiro do abrigo, pelo celular: vê apenas as suas abas,
 * registra uma doação e o público passa a ver o total, sem a observação.
 */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('quem cuida do financeiro registra uma receita e o público vê o total', async ({ browser }) => {
  const iva = await browser.newPage();
  await signIn(iva, 'iva');
  await iva.goto('/organizacoes/abrigo-sol/admin');
  await acceptTerms(iva);

  const areas = iva.getByRole('navigation', { name: 'Áreas do painel' });
  await expect(areas.getByRole('link')).toHaveText(['Início', 'Equipe', 'Comunicação', 'Financeiro', 'Ajustes']);
  // Na primeira visita, o guia da função vem antes. Dispensado, não volta.
  await iva.getByRole('button', { name: 'Entendi' }).click();
  // O menu é uma linha só: o conteúdo começa na metade de cima da tela.
  const heading = await iva.getByRole('heading', { name: 'Para resolver hoje' }).boundingBox();
  expect(heading.y).toBeLessThan(iva.viewportSize().height / 2);

  await areas.getByRole('link', { name: 'Financeiro' }).click();
  await iva.getByRole('link', { name: 'Prestação de contas' }).click();
  await iva.getByRole('button', { name: 'Novo lançamento' }).click();
  await iva.getByRole('combobox', { name: 'Categoria' }).click();
  await iva.getByRole('option').first().click();
  await iva.getByLabel(/^Valor/).fill('150');
  await iva.getByLabel('Observação').fill('Rifa de dezembro');
  await iva.getByRole('button', { name: 'Registrar lançamento' }).click();
  await expect(iva.getByText('Rifa de dezembro')).toBeVisible();

  // Aba que a pessoa não pode usar cai no início, em vez de abrir com erro.
  await iva.goto('/organizacoes/abrigo-sol/admin?tab=operational:animals');
  await expect(iva.getByRole('heading', { name: 'Para resolver hoje' })).toBeVisible();

  const visitor = await browser.newPage();
  await visitor.goto('/organizacoes/abrigo-sol?tab=finance');
  await expect(visitor.locator('dd').first()).toHaveText(/150,00/);
  await expect(visitor.getByText('Rifa de dezembro')).toHaveCount(0);
});
