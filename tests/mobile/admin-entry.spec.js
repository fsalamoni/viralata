/** Entrada da administração com justificativa: abre, cuida, encerra e fica registrada. */
import { expect, test } from '@playwright/test';
import { expectReadable } from './axe.mjs';
import { signIn } from './people.mjs';

const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
const noSideScroll = async (page) => expect(await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
)).toBeLessThanOrEqual(1);
const WHY = 'Pediram ajuda para arrumar o cadastro.';

async function enter(page, action) {
  await page.getByRole('button', { name: action }).click();
  await page.getByLabel('Motivo').selectOption('support');
  await page.getByLabel('O que aconteceu').fill(WHY);
}
const loaded = (page) => expect(page.getByText('Não foi possível carregar', { exact: false })).toHaveCount(0);

test('a administração entra em abrigo, comunidade e pessoa com justificativa', async ({ page }) => {
  test.setTimeout(240_000);
  await signIn(page, 'zoe');
  // Sem acesso aberto, o painel do abrigo não abre pelo endereço.
  await page.goto('/organizacoes/abrigo-sol/admin');
  await page.getByRole('button', { name: 'Só os essenciais' }).click();
  await expect(page).toHaveURL(/organizacoes\/abrigo-sol$/);

  await page.goto('/admin/organizacoes/abrigo-sol');
  await expect(page.getByText('A administração nunca entrou aqui.')).toBeVisible();
  await enter(page, 'Entrar na gestão');
  await shot(page, 'entrada-motivo');
  await page.getByRole('button', { name: 'Registrar e entrar' }).click();
  await expect(page).toHaveURL(/abrigo-sol\/admin/);
  await expect(page.getByTestId('admin-entry-bar')).toContainText('Abrigo Sol');
  await expect(page.getByTestId('manage-bar')).toContainText('Você entrou como administração da Viralata');
  await expect(page.getByText('Acesso aberto e registrado.')).toHaveCount(0);
  await expectReadable(page);
  await noSideScroll(page);
  await shot(page, 'entrada-painel');

  // Nenhuma tela pode pedir ao banco algo que o acesso não libera.
  const denied = [];
  let where = '';
  page.on('console', (m) => /permission/i.test(m.text()) && denied.push(`${where}: ${m.text().slice(0, 200)}`));
  // Todas as abas liberadas carregam; conversas e ouvidoria não abrem.
  for (const tab of ['applications', 'ops_medications', 'numbers', 'tasks', 'team', 'roster', 'foster', 'operations', 'feed', 'exhibitions', 'events',
    'announcements', 'store', 'donations', 'finance', 'godparents', 'sponsors', 'general', 'documents', 'certificates']) {
    where = tab;
    await page.goto(`/organizacoes/abrigo-sol/admin?tab=${tab}`);
    await expect(page.getByTestId('manage-bar')).toBeVisible();
    await page.waitForLoadState('networkidle', { timeout: 1500 }).catch(() => {});
    await loaded(page);
  }
  await page.goto('/organizacoes/abrigo-sol/admin?tab=feed');
  await expect(page.getByRole('link', { name: 'Mural' })).toBeVisible();
  expect(denied).toEqual([]);
  await expect(page.getByRole('link', { name: 'Ouvidoria' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Conversas' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Encerrar' }).click();
  await expect(page).toHaveURL(/admin\/organizacoes\/abrigo-sol$/);
  await expect(page.getByTestId('admin-entry-bar')).toHaveCount(0);
  await expect(page.getByText(WHY)).toBeVisible();
  await expect(page.getByText(/Encerrado em/)).toBeVisible();

  await page.goto('/admin/comunidades/turma-sol');
  await enter(page, 'Entrar na gestão');
  await page.getByRole('button', { name: 'Registrar e entrar' }).click();
  await expect(page).toHaveURL(/turma-sol\/gestao/);
  await expect(page.getByTestId('community-manage-page')).toBeVisible();
  for (const tab of ['eventos', 'convites', 'dados']) {
    await page.goto(`/comunidade/turma-sol/gestao?tab=${tab}`);
    await expect(page.getByTestId('community-manage-page')).toBeVisible();
    await loaded(page);
  }
  await page.getByRole('button', { name: 'Encerrar' }).click();

  await page.goto('/admin');
  await page.getByRole('searchbox', { name: 'Buscar na administração' }).fill('lia');
  await page.getByRole('link', { name: /Lia/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Voluntariado' })).toHaveCount(0);
  await enter(page, 'Ver dados da pessoa');
  await page.getByRole('button', { name: 'Registrar e entrar' }).click();
  await expect(page.getByText('lia@example.org')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Voluntariado' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Abrigo Sol/ })).toBeVisible();
  await loaded(page);
  await shot(page, 'entrada-pessoa');

  await page.goto('/admin/acessos');
  await expect(page.getByText(WHY)).toHaveCount(3);
  await expect(page.getByText(/Aberto agora/)).toHaveCount(1);
  await expectReadable(page);
  await noSideScroll(page);
  await shot(page, 'entrada-registro');
  await page.getByRole('button', { name: 'Encerrar' }).click();
  await expect(page.getByTestId('admin-entry-bar')).toHaveCount(0);
});
