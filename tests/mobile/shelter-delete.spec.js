/**
 * Criar e excluir um abrigo no celular. Com animal para adoção, a exclusão explica o que falta.
 *
 * As configurações de Funções e permissões também ficam aqui: valem para o banco
 * inteiro, e só os testes de um mesmo arquivo rodam um depois do outro.
 */
import { expect, test } from '@playwright/test';
import { expectReadable } from './axe.mjs';
import { acceptTerms, signIn } from './people.mjs';

const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
const noSideScroll = async (page) => expect(await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
)).toBeLessThanOrEqual(1);

async function deleteShelter(page) {
  await page.getByRole('button', { name: 'Excluir abrigo' }).click();
  await page.getByRole('button', { name: 'Excluir definitivamente' }).click();
}

test('abrigo com animal não é excluído; abrigo novo é criado e excluído', async ({ page }) => {
  await signIn(page, 'olga');
  await page.goto('/organizacoes/vila-pata/admin?tab=general');
  await acceptTerms(page);
  await deleteShelter(page);
  await expect(page.getByText('Este abrigo ainda tem 1 animal para adoção.')).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  await page.goto('/organizacoes/criar');
  await page.locator('#name').fill('Abrigo Novo');
  await page.getByRole('button', { name: 'Continuar para o Termo de Adesão' }).click();
  const term = page.getByRole('dialog');
  for (let i = 0; i < 3; i += 1) await term.getByRole('checkbox').nth(i).check();
  await term.locator('#single-acc-signature').fill('Olga Prado');
  await term.locator('#single-acc-cpf').fill('529.982.247-25');
  await term.getByRole('button', { name: 'Aceitar DPA e criar abrigo' }).click();
  await expect(page).toHaveURL(/\/organizacoes\/(?!criar)[^/]+\/admin/);
  await page.goto(`${new URL(page.url()).pathname}?tab=general`);
  await deleteShelter(page);
  await expect(page.getByText('Abrigo excluído.')).toBeVisible();
});

test('a administração fecha e reabre o cadastro de abrigos', async ({ page, browser }) => {
  await signIn(page, 'zoe');
  await page.goto('/admin/funcoes');
  const toggle = page.getByRole('switch', { name: 'Receber abrigos novos' });
  const save = page.getByRole('button', { name: 'Salvar', exact: true });
  await toggle.click();
  await save.click();
  await expect(toggle).not.toBeChecked();
  await expect(save).toBeDisabled();

  const visitor = await browser.newPage();
  await visitor.goto('/organizacoes');
  await expect(visitor.getByRole('heading', { name: 'Abrigos', exact: true })).toBeVisible();
  await expect(visitor.getByRole('link', { name: 'Cadastrar abrigo' })).toHaveCount(0);
  const beto = await browser.newPage();
  await signIn(beto, 'beto');
  await beto.goto('/organizacoes/criar');
  await expect(beto.getByText('Não estamos recebendo abrigos no momento')).toBeVisible();

  await toggle.click();
  await save.click();
  await expect(save).toBeDisabled();
  await visitor.reload();
  await expect(visitor.getByRole('link', { name: 'Cadastrar abrigo' }).first()).toBeVisible();
});

test('a administração edita um cargo e o abrigo dá esse cargo em um toque', async ({ page, browser }) => {
  test.setTimeout(180_000);
  await signIn(page, 'zoe');
  await page.goto('/admin/funcoes');
  await page.getByRole('button', { name: 'Só os essenciais' }).click();
  await expect(page.getByRole('heading', { name: 'Quem é quem' })).toBeVisible();
  await expectReadable(page);
  await noSideScroll(page);
  await page.locator('summary', { hasText: 'Financeiro' }).click();
  await page.getByLabel('Nome do cargo').last().fill('Tesouraria');
  await shot(page, 'funcoes-admin');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByText('Salvo. Já vale para todo mundo.')).toBeVisible();

  const cleo = await browser.newPage();
  await signIn(cleo, 'cleo');
  await cleo.goto('/organizacoes/lar-verde/admin?tab=team');
  await acceptTerms(cleo);
  await cleo.locator('summary', { hasText: 'Beto Nery' }).click();
  await cleo.getByText('Tesouraria', { exact: true }).click();
  await expect(cleo.getByText('Beto Nery agora tem o cargo Tesouraria.')).toBeVisible();
  await expect(cleo.getByText('Tesouraria · Cuida de: doações, contas')).toBeVisible();
  await cleo.getByRole('button', { name: 'Ajustar ponto a ponto' }).click();
  await cleo.getByRole('checkbox', { name: /Animais/ }).click();
  await expect(cleo.getByText('Escolha um cargo pronto ou marque ponto a ponto.')).toBeVisible();
  await noSideScroll(cleo);
  await shot(cleo, 'funcoes-equipe');
});
