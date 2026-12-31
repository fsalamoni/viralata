/** Loja: a equipe abre, cadastra e publica; outra pessoa compra; a equipe confirma com o frete e a pessoa vê como pagar. */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('abrir a loja, vender e combinar o frete', async ({ browser }) => {
  const pia = await browser.newPage();
  await signIn(pia, 'pia');
  await pia.goto('/organizacoes/abrigo-sol/admin?tab=store');
  await acceptTerms(pia);
  await pia.getByRole('button', { name: 'Abrir a loja' }).click();
  await pia.getByRole('button', { name: 'Novo produto' }).click();
  const form = pia.getByRole('dialog');
  await form.getByLabel('Nome', { exact: true }).fill('Camiseta do abrigo');
  await form.getByLabel('Preço (R$)').fill('45');
  await form.getByRole('button', { name: 'Correios ou transportadora' }).click();
  await form.getByRole('button', { name: 'Salvar' }).click();
  await pia.getByRole('button', { name: 'Pôr a chave Pix' }).click();
  await pia.getByLabel('Chave Pix').fill('abrigo@example.org');
  await pia.getByRole('button', { name: 'Salvar ajustes' }).click();
  await expect(pia.getByRole('button', { name: 'Pôr a chave Pix' })).toHaveCount(0);
  await pia.getByRole('button', { name: 'Publicar a loja' }).click();
  await expect(pia.getByText('Aparece na página do abrigo e recebe pedidos.')).toBeVisible();

  const edu = await browser.newPage();
  await signIn(edu, 'edu');
  await edu.goto('/mercado');
  await acceptTerms(edu);
  await edu.getByRole('button', { name: /Camiseta do abrigo/ }).click();
  await edu.getByRole('button', { name: 'Comprar' }).click();
  await edu.getByLabel('Endereço de entrega').fill('Rua das Flores, 10');
  await edu.getByRole('button', { name: 'Enviar pedido' }).click();
  await edu.getByRole('link', { name: 'Ver minhas compras' }).click();
  await expect(edu.getByText(/Pague só depois disso/)).toBeVisible();
  await expect(edu.getByText('abrigo@example.org')).toHaveCount(0);

  await pia.goto('/organizacoes/abrigo-sol/admin?tab=store');
  await pia.getByRole('button', { name: 'Confirmar pedido' }).click();
  await pia.getByLabel('Frete (R$)').fill('18,50');
  await pia.getByRole('dialog').getByRole('button', { name: 'Confirmar pedido' }).click();
  await expect(pia.getByRole('button', { name: 'Recebi o pagamento' })).toBeVisible();

  await edu.reload();
  await expect(edu.getByText('O abrigo confirmou. Falta pagar:')).toBeVisible();
  await expect(edu.getByText('abrigo@example.org')).toBeVisible();
  await expect(edu.getByText(/63,50/)).toBeVisible();
});
