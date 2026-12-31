/**
 * A página do pet no celular, com a pessoa dentro da conta: os botões principais
 * ficam livres da barra de navegação, o favorito fica guardado e a mensagem
 * enviada chega ao abrigo.
 */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('favoritar e conversar pela página do pet', async ({ browser }) => {
  const leo = await browser.newPage();
  await signIn(leo, 'leo');
  await leo.goto('/pet/mel');
  await acceptTerms(leo);

  // trial: confere que nada cobre o botão, sem clicar.
  await leo.getByRole('button', { name: 'Quero adotar' }).click({ trial: true });

  await leo.getByRole('button', { name: 'Favoritar este pet' }).first().click();
  await expect(leo.getByText('Pet favoritado')).toBeVisible();
  await leo.goto('/meu-painel#favoritos');
  await expect(leo.getByRole('link', { name: /Mel/ }).first()).toBeVisible();

  await leo.goto('/pet/mel');
  await leo.getByRole('button', { name: 'Conversar com quem cuida' }).click();
  await leo.getByRole('textbox', { name: 'Mensagem' }).fill('Oi! A Mel gosta de crianças?');
  await leo.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(leo.getByRole('textbox', { name: 'Mensagem' })).toHaveValue('');

  const rui = await browser.newPage();
  await signIn(rui, 'rui');
  await rui.goto('/organizacoes/abrigo-sol/admin?tab=engagement:chat');
  await acceptTerms(rui);
  await rui.getByRole('button', { name: /Leo Prado/ }).first().click();
  await expect(rui.getByText('Oi! A Mel gosta de crianças?').last()).toBeVisible();
});
