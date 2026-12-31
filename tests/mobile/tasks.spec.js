/**
 * Tarefas da equipe pelo celular: a administração cria e diz quem faz; a
 * pessoa, que não tem acesso ao painel, recebe o aviso e conclui no perfil.
 */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('criar tarefa para alguém da equipe, aviso e conclusão', async ({ browser }) => {
  const lena = await browser.newPage();
  await signIn(lena, 'lena');
  await lena.goto('/organizacoes/abrigo-sol/admin?tab=tasks');
  await acceptTerms(lena);
  await lena.getByRole('button', { name: 'Nova tarefa' }).first().click();
  await lena.getByLabel('O que precisa ser feito').fill('Buscar ração na loja');
  await lena.getByLabel('Quem faz').click();
  await lena.getByRole('option', { name: 'Otto Braga' }).click();
  await lena.getByRole('button', { name: 'Criar tarefa' }).click();
  await expect(lena.getByRole('button', { name: 'Buscar ração na loja', exact: true })).toBeVisible();

  const otto = await browser.newPage();
  await signIn(otto, 'otto');
  await otto.goto('/feed'); // o perfil abre sem pedir o aceite dos termos
  await acceptTerms(otto);
  await otto.goto('/perfil#tarefas');
  await otto.getByRole('button', { name: /^Notificações/ }).click();
  await expect(otto.getByText('Uma tarefa ficou com você')).toBeVisible();
  await otto.keyboard.press('Escape');
  await otto.getByRole('button', { name: 'Buscar ração na loja', exact: true }).click();
  await otto.getByRole('button', { name: 'Concluir', exact: true }).click();
  await expect(otto.getByRole('button', { name: 'Buscar ração na loja', exact: true })).toHaveCount(0);

  await lena.reload();
  await lena.getByRole('button', { name: /^Concluídas/ }).click();
  await expect(lena.getByRole('button', { name: 'Buscar ração na loja', exact: true })).toBeVisible();
});
