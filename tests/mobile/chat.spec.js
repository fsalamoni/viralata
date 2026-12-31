/**
 * Conversa com o abrigo pelo celular: a pessoa escreve, a equipe responde pelo
 * painel e a resposta aparece como nova na lista de conversas.
 */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('escrever para o abrigo, resposta da equipe e mensagem nova na lista', async ({ browser }) => {
  const vera = await browser.newPage();
  await signIn(vera, 'vera');
  await vera.goto('/chat?abrigo=abrigo-sol');
  await acceptTerms(vera);
  await vera.getByLabel('Mensagem', { exact: true }).fill('Vocês recebem cobertores?');
  await vera.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(vera.getByRole('log').getByText('Vocês recebem cobertores?')).toBeVisible();
  await vera.getByRole('button', { name: 'Voltar para as conversas' }).click();

  const hugo = await browser.newPage();
  await signIn(hugo, 'hugo');
  await hugo.goto('/organizacoes/abrigo-sol/admin?tab=chat');
  await acceptTerms(hugo);
  await hugo.getByRole('button', { name: /Vera Luna.*Responder/s }).click();
  await hugo.getByLabel('Mensagem', { exact: true }).fill('Recebemos sim!');
  await hugo.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(hugo.getByRole('log').getByText('Recebemos sim!')).toBeVisible();

  // A resposta chega sozinha, marcada como nova, e deixa de ser nova ao abrir.
  await vera.getByRole('button', { name: /Abrigo Sol.*Recebemos sim!.*Mensagem nova/s }).click();
  await expect(vera.getByRole('log').getByText('Recebemos sim!')).toBeVisible();
  await vera.getByRole('button', { name: 'Voltar para as conversas' }).click();
  await expect(vera.getByRole('button', { name: /Abrigo Sol/ })).toBeVisible();
  await expect(vera.getByText('Mensagem nova')).toHaveCount(0);
});
