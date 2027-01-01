/** Aparência e textos: mudar com prévia, publicar, e voltar a uma versão anterior. */
import { expect, test } from '@playwright/test';
import { expectReadable } from './axe.mjs';
import { signIn } from './people.mjs';

const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
const noSideScroll = async (page) => expect(await page.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
)).toBeLessThanOrEqual(1);
const primary = (page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--primary').trim());
const TITLE = 'Ache seu companheiro';

test('a administração muda cores e textos, publica e volta atrás', async ({ page, browser, baseURL }) => {
  test.setTimeout(240_000);
  const visitor = await (await browser.newContext({ baseURL })).newPage();
  const visit = async (path = '/') => {
    await visitor.goto(path);
    await expect(visitor.getByRole('heading', { level: 1 })).toBeVisible();
  };
  await visit();
  const original = await primary(visitor);

  await signIn(page, 'zoe');
  await page.goto('/admin/aparencia');
  await page.getByRole('button', { name: 'Só os essenciais' }).click();
  await expect(page.getByRole('heading', { name: 'Cores' })).toBeVisible();
  await expect(page.getByTestId('appearance-preview-bar')).toHaveCount(0);
  await expectReadable(page);
  await noSideScroll(page);
  await shot(page, 'aparencia-cores');

  await page.getByText('Claro', { exact: true }).click();
  // Amarelo claro não serve para botão: o tom é ajustado e a página continua legível.
  await page.getByLabel('Cor principal', { exact: true }).fill('#ffe94a');
  await expect(page.getByText('Ajustamos o tom', { exact: false }).first()).toBeVisible();
  await expect(page.getByTestId('appearance-preview-bar')).toContainText('Prévia: só você vê.');
  await expectReadable(page);
  await page.getByLabel('Cor principal', { exact: true }).fill('#1d4ed8');
  await expect.poll(() => primary(page)).toMatch(/^22\d /);

  await page.goto('/admin/aparencia?tab=forma');
  await page.getByText('Retos', { exact: true }).click();
  await shot(page, 'aparencia-forma');

  await page.goto('/admin/aparencia?tab=inicio');
  await page.getByRole('button', { name: 'Subir: Como funciona a adoção' }).click();
  await shot(page, 'aparencia-inicio');

  await page.goto('/admin/aparencia?tab=textos');
  await page.getByText('Pets', { exact: true }).last().click();
  await page.getByRole('textbox', { name: /^Título .o primeiro/ }).fill(TITLE);
  await expectReadable(page);
  await noSideScroll(page);
  await shot(page, 'aparencia-textos');

  // Aviso com uma palavra que não existe nele: o campo diz quais valem.
  await page.goto('/admin/aparencia?tab=avisos');
  await page.getByText('Lar temporário', { exact: true }).click();
  const notice = page.getByRole('textbox', { name: 'Para o abrigo: aceito, texto' });
  await notice.fill('Boa notícia: {nome} vai acolher {pet}!');
  await expect(page.getByText('Este aviso não tem {nome}. Use só {pessoa}, {pet}.')).toBeVisible();
  await noSideScroll(page);
  await shot(page, 'aparencia-avisos');
  await notice.fill('Boa notícia: {pessoa} vai acolher {pet}!');
  await expect(page.getByText('Este aviso não tem')).toHaveCount(0);
  await expectReadable(page);

  // A prévia acompanha quem edita pelo site, e só essa pessoa.
  await page.goto('/?previa=1');
  await expect(page.getByRole('heading', { name: 'Adoção responsável começa aqui.' })).toBeVisible();
  await expect(page.getByTestId('appearance-preview-bar')).toBeVisible();
  await expectReadable(page);
  await shot(page, 'aparencia-previa');
  await visit();
  expect(await primary(visitor)).toBe(original);

  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Rascunho guardado. Nada mudou no site.')).toBeVisible();
  await page.getByRole('button', { name: 'Descartar' }).click();
  await page.goto('/admin/aparencia');
  expect(await primary(page)).toBe(original);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByText('Publicado. Já vale para todo mundo.')).toBeVisible();
  await expect(page.getByTestId('appearance-preview-bar')).toHaveCount(0);

  await visit();
  await expect.poll(() => primary(visitor)).toMatch(/^22\d /);
  await expectReadable(visitor);
  await shot(visitor, 'aparencia-publicada');
  await visit('/feed');
  await expect(visitor.getByText(TITLE, { exact: false })).toBeVisible();

  // Volta ao original, que vira mais uma versão no histórico.
  await page.goto('/admin/aparencia?tab=historico');
  await expect(page.getByText(/no ar/)).toBeVisible();
  await page.getByRole('button', { name: 'Ver a aparência original' }).click();
  await page.getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByRole('button', { name: 'Abrir esta versão' })).toHaveCount(1);
  await expect(page.getByTestId('appearance-preview-bar')).toHaveCount(0);
  await shot(page, 'aparencia-historico');
  await visit();
  // `expectReadable` deixou o visitante no outro tema: vale a cor original de qualquer um dos dois.
  await expect.poll(() => primary(visitor)).toMatch(/^1[67] /);
});
