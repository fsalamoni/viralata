/**
 * Cadastrar um pet no celular, até ele aparecer para quem procura. Existe
 * porque o formulário já ficou travado no meio sem ninguém perceber.
 */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

const PHOTO = {
  name: 'foto.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64'),
};

async function createPet(page, { name, shelter }) {
  const next = () => page.getByRole('button', { name: 'Continuar' }).click();
  await page.goto('/pets/new');
  await acceptTerms(page);
  if (shelter) {
    await page.getByRole('combobox').first().click();
    await page.getByRole('option', { name: shelter }).click();
  }
  await page.locator('input[type="file"]').first().setInputFiles(PHOTO);
  await expect(page.locator('form img').first()).toBeVisible();
  await next();
  await expect(page.getByRole('heading', { name: 'Sobre o pet' })).toBeVisible();
  // Continuar sem preencher explica o que falta, em vez de não fazer nada.
  await next();
  await expect(page.getByText('Selecione a espécie')).toBeVisible();
  await page.locator('#name').fill(name);
  for (const option of ['Cachorro', 'Médio', 'Adulto', 'Macho']) {
    await page.getByRole('button', { name: option, exact: true }).click();
  }
  await page.locator('#description').fill('Adora passear de manhã.');
  await page.locator('#city').fill('Porto Alegre');
  await page.locator('#state').fill('RS');
  await next();
  await page.getByRole('button', { name: 'Vacinado', exact: true }).click();
  await next();
  if (shelter) {
    await page.locator('#rescue_name').fill('Resgate da ponte');
    await next();
  }
  await expect(page.getByRole('heading', { name: 'Revisão' })).toBeVisible();
  await page.getByRole('button', { name: 'Cadastrar Pet' }).click();
  await expect(page).toHaveURL(/\/pets\/(?!new)[^/]+$/);
}

for (const [who, pet] of [
  ['bia', { name: 'Bidu' }],
  ['caio', { name: 'Pipoca', shelter: 'Abrigo Sol' }],
]) {
  test(`${pet.shelter ? 'o abrigo' : 'a tutora'} cadastra um pet e ele aparece para quem procura`, async ({ page, browser }) => {
    await signIn(page, who);
    await createPet(page, pet);
    // Quem tem pets vê mais botões no topo: o menu não pode sair da tela.
    await expect(page.getByRole('button', { name: 'Abrir menu de navegação' })).toBeInViewport({ ratio: 1 });
    const visitor = await browser.newPage();
    await visitor.goto('/feed');
    await visitor.getByRole('link', { name: new RegExp(pet.name) }).first().click();
    await expect(visitor.getByText('Adora passear de manhã.').first()).toBeVisible();
  });
}
