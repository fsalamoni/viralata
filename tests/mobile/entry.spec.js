/**
 * Entrar só para cuidar de um abrigo: a conta nova não passa pelas perguntas da
 * casa nem ganha um feed de pets, e pode ligar a adoção quando quiser.
 */
import { expect, test } from '@playwright/test';
import { expectReadable } from './axe.mjs';
import { acceptTerms, signIn } from './people.mjs';

const bar = (page) => page.getByRole('navigation', { name: 'Navegação inferior (mobile)' }).getByRole('link');
const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null);

test('conta nova pela porta do abrigo, sem adoção, e liga depois', async ({ page }) => {
  await signIn(page, 'nina');
  await page.goto('/entrar/abrigo?codigo=ABCD2345');
  await expect(page).toHaveURL(/\/acesso$/);
  await page.getByRole('button', { name: 'Só os essenciais' }).click();
  await expect(page.getByRole('radio', { name: /Meu abrigo/ })).toBeChecked();
  const pets = page.getByRole('switch', { name: 'Também quero ver e adotar pets' });
  await expect(pets).not.toBeChecked();
  await expectReadable(page);
  await shot(page, 'acesso');
  // Quem escolhe adotar não precisa responder de novo.
  await page.getByRole('radio', { name: /Adotar/ }).check();
  await expect(pets).toHaveCount(0);
  await page.getByRole('radio', { name: /Meu abrigo/ }).check();
  await page.getByRole('button', { name: 'Continuar' }).click();

  // O convite que veio no endereço continua lá.
  await expect(page).toHaveURL(/\/entrar\/abrigo\?codigo=ABCD2345$/);
  await expect(page.getByLabel('Tenho um código de convite')).toHaveValue('ABCD2345');

  await page.goto('/');
  await expect(page.getByText('Passo 1 de 1')).toBeVisible();
  await page.getByLabel('Nome').fill('Nina Sá');
  await page.getByLabel('Cidade').fill('Canoas');
  await page.getByLabel('Estado').selectOption('RS');
  await page.getByRole('button', { name: 'Concluir' }).click();
  const terms = page.getByRole('dialog');
  for (let i = 0; i < 9; i += 1) await terms.getByRole('checkbox').nth(i).check();
  await terms.getByRole('button', { name: 'Continuar' }).click();

  await expect(page).toHaveURL(/\/perfil$/);
  await expect(bar(page)).toHaveText(['Abrigos', 'Comunidades', 'Eventos', 'Conversas', 'Minha área']);
  await expect(page.getByRole('link', { name: /Radar de pets/ })).toHaveCount(0);
  await expect(page.getByText('Você não faz parte da equipe de nenhum abrigo.')).toBeVisible();
  await shot(page, 'perfil');

  await page.goto('/feed');
  await expect(page.getByText('A adoção está desligada na sua conta')).toBeVisible();
  await expectReadable(page);
  await shot(page, 'feed');
  await page.getByRole('button', { name: 'Ligar adoção' }).click();
  // Agora sim as perguntas da casa, que escolhem os pets.
  await expect(page.getByRole('heading', { name: 'Onde você mora?' })).toBeVisible();
});

test('conta antiga começa com a adoção ligada e pode desligar', async ({ page }) => {
  await signIn(page, 'davi');
  await page.goto('/organizacoes');
  await acceptTerms(page);
  await page.goto('/preferencias#adocao');
  const pets = page.getByRole('switch', { name: 'Quero ver e adotar pets' });
  await expect(pets).toBeChecked();
  await expect(bar(page).first()).toHaveText('Pets');
  await pets.click();
  await expect(pets).not.toBeChecked();
  await expect(bar(page).first()).toHaveText('Abrigos');
  await shot(page, 'preferencias');
  await page.reload();
  await expect(pets).not.toBeChecked();
  await page.goto('/quero-adotar/qualquer');
  await expect(page.getByText('A adoção está desligada na sua conta')).toBeVisible();
});
