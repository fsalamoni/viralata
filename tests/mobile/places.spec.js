/**
 * "Onde você está": quem trabalha num abrigo vai à própria área e volta em dois
 * toques, e o menu de baixo acompanha o lugar.
 */
import { expect, test } from '@playwright/test';
import { expectReadable } from './axe.mjs';
import { acceptTerms, signIn } from './people.mjs';

const bar = (page) => page.getByRole('navigation', { name: 'Navegação inferior (mobile)' }).getByRole('link');
const noSideScroll = async (page) => expect(await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
)).toBeLessThanOrEqual(1);

test('sem conta: a barra de baixo leva às páginas públicas e à entrada', async ({ page }) => {
  await page.goto('/organizacoes');
  await expect(bar(page)).toHaveText(['Pets', 'Abrigos', 'Comunidades', 'Eventos', 'Entrar']);
  await expect(page.getByRole('button', { name: /Trocar de lugar/ })).toHaveCount(0);
});

test('quem cuida de um abrigo e de uma comunidade troca de lugar', async ({ page }) => {
  await signIn(page, 'ravi');
  await page.goto('/organizacoes/patas-rio/admin');
  await acceptTerms(page);
  const switcher = page.getByRole('button', { name: /Trocar de lugar/ });
  const go = async (name) => {
    await switcher.click();
    await page.getByRole('menuitem', { name }).click();
  };
  await expect(switcher).toHaveText('Patas do Rio');
  await expect(bar(page)).toHaveText(['Início', 'Animais', 'Pedidos', 'Mural', 'Tarefas']);
  await noSideScroll(page);

  await switcher.click();
  await expect(page.getByRole('menuitem')).toHaveCount(5);
  await expectReadable(page);
  await page.keyboard.press('Escape');

  await go(/Minha área/);
  await expect(page).toHaveURL(/\/perfil$/);
  await expect(switcher).toHaveText('Minha área');
  await expect(bar(page)).toHaveText(['Pets', 'Abrigos', 'Comunidades', 'Conversas', 'Minha área']);

  // Cada lugar diz o papel e separa a gestão da página pública.
  await expect(page.getByText('Responsável pelo abrigo, pode tudo')).toBeVisible();
  await expect(page.getByText('Você criou e administra')).toBeVisible();
  await page.getByText('O que você pode fazer aqui').click();
  await expect(page.getByText('Pets, saúde, pedidos de adoção, lares, feiras, estoque e loja.')).toBeVisible();
  await expectReadable(page);
  await noSideScroll(page);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/minha-area.png`, fullPage: true });
  await page.getByRole('link', { name: 'Abrir gestão de Patas do Rio' }).click();
  await expect(page).toHaveURL(/patas-rio\/admin$/);
  await go(/Minha área/);

  await go(/Patas do Rio/);
  await expect(page).toHaveURL(/patas-rio\/admin/);
  // O mural da barra é o de dentro do painel, e a página pública fica a um toque.
  await bar(page).filter({ hasText: 'Mural' }).click();
  await expect(page).toHaveURL(/patas-rio\/admin\?tab=feed/);
  await page.getByRole('link', { name: 'Ver página pública' }).click();
  await expect(page).toHaveURL(/\/organizacoes\/patas-rio$/);
  await expect(switcher).toHaveText('Minha área');

  await go(/Vizinhos do Rio/);
  await expect(bar(page)).toHaveText(['Mural', 'Conversas', 'Eventos', 'Pessoas', 'Ajustes']);

  // A página inicial volta ao último lugar aberto.
  await page.goto('/');
  await expect(page).toHaveURL(/\/comunidade\/vizinhos-rio$/);

  // Trocar não grava nada escondido: abrir o feed é só abrir o feed.
  await page.goto('/feed');
  await expect(page).toHaveURL(/\/feed$/);
  await page.getByRole('button', { name: 'Sua conta' }).click();
  await expect(page.getByRole('menuitem', { name: 'Minhas adoções' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Pets que eu anunciei' })).toHaveCount(0);
  await page.getByRole('menuitemradio', { name: 'Escuro' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expectReadable(page);
});
