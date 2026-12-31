/** Conversas pelo celular: com o abrigo e entre duas pessoas, com bloqueio. */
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

test('bloquear uma pessoa fecha a conversa para os dois lados, e desbloquear reabre', async ({ browser }) => {
  const tara = await browser.newPage();
  await signIn(tara, 'tara');
  await tara.goto('/chat');
  await acceptTerms(tara);

  const ian = await browser.newPage();
  await signIn(ian, 'ian');
  await ian.goto('/chat');
  await acceptTerms(ian);
  await ian.getByRole('button', { name: 'Nova conversa' }).first().click();
  await ian.getByRole('searchbox', { name: 'Buscar pessoa' }).fill('Tara');
  await ian.getByRole('button', { name: /Tara Gomes/ }).click();
  const field = ian.getByLabel('Mensagem', { exact: true });
  await field.fill('Oi, Tara');
  await ian.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(ian.getByRole('log').getByText('Oi, Tara')).toBeVisible();

  await tara.getByRole('button', { name: /Ian Freitas/ }).click();
  await tara.getByRole('button', { name: 'Opções da conversa' }).click();
  await tara.getByRole('menuitem', { name: 'Bloquear esta pessoa' }).click();
  await tara.getByRole('button', { name: 'Bloquear', exact: true }).click();
  await expect(tara.getByText('Você bloqueou esta pessoa.')).toBeVisible();
  await expect(ian.getByText('Não é possível escrever nesta conversa.')).toBeVisible();
  await expect(field).toHaveCount(0);

  await tara.getByRole('button', { name: 'Desbloquear' }).click();
  await expect(field).toBeVisible();
  await field.fill('Desculpe a insistência');
  await ian.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(tara.getByRole('log').getByText('Desculpe a insistência')).toBeVisible();
});
