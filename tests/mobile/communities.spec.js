/** Comunidade do começo ao fim, com duas pessoas: criar, publicar, entrar, conversar e excluir. */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('criar a comunidade, publicar, receber gente e excluir', async ({ browser }) => {
  const rita = await browser.newPage();
  await signIn(rita, 'rita');
  await rita.goto('/comunidade/criar');
  await acceptTerms(rita);
  await rita.getByLabel('Nome').fill('Amigos da Restinga');
  await rita.getByLabel('Cidade (opcional)').fill('Porto Alegre');
  await rita.getByRole('button', { name: 'Criar comunidade' }).click();
  await expect(rita.getByRole('heading', { name: 'Amigos da Restinga' })).toBeVisible();
  // As abas cabem na tela do celular.
  for (const name of ['Mural', 'Conversas', 'Eventos', 'Pessoas']) {
    await expect(rita.getByRole('tab', { name })).toBeInViewport({ ratio: 1 });
  }
  await rita.getByRole('button', { name: 'Nova publicação' }).click();
  await rita.getByRole('dialog').getByLabel('Mensagem').fill('Sejam bem-vindos!');
  await rita.getByRole('dialog').getByRole('button', { name: 'Publicar' }).click();
  await expect(rita.getByText('Sejam bem-vindos!')).toBeVisible();

  // Sem conta, a publicação aparece no mural aberto e leva à comunidade.
  const visitor = await browser.newPage();
  await visitor.goto('/mural');
  await expect(visitor.getByText('Sejam bem-vindos!')).toBeVisible();
  await expect(visitor.getByRole('link', { name: 'Amigos da Restinga' })).toBeVisible();

  const tito = await browser.newPage();
  await signIn(tito, 'tito');
  await tito.goto('/comunidade');
  await acceptTerms(tito);
  await tito.getByRole('searchbox', { name: 'Buscar comunidade' }).fill('restinga');
  await tito.getByRole('link', { name: /Amigos da Restinga/ }).click();
  await tito.getByRole('button', { name: 'Participar' }).click();
  await expect(tito.getByRole('button', { name: 'Sair' })).toBeVisible();
  await tito.getByRole('tab', { name: 'Conversas' }).click();
  await tito.getByRole('button', { name: 'Nova conversa' }).click();
  const form = tito.getByRole('dialog');
  await form.getByLabel('Assunto').fill('Passeio no sábado?');
  await form.getByLabel('Mensagem').fill('Quem leva os cachorros?');
  await form.getByRole('button', { name: 'Abrir conversa' }).click();
  await expect(tito.getByRole('heading', { name: 'Passeio no sábado?' })).toBeVisible();

  await rita.reload();
  await rita.getByRole('tab', { name: 'Conversas' }).click();
  await rita.getByText('Passeio no sábado?').click();
  await rita.getByPlaceholder('Escreva uma resposta').fill('Eu levo!');
  await rita.getByRole('button', { name: 'Responder' }).click();
  await expect(rita.getByText('Eu levo!')).toBeVisible();

  // Cuidar da comunidade é em outra tela, e quem só participa não entra nela.
  const manage = rita.url().split('?')[0] + '/gestao';
  await tito.goto(manage);
  await expect(tito.getByText('Só quem administra abre a gestão')).toBeVisible();
  await tito.getByRole('link', { name: 'Ver a página da comunidade' }).click();
  await rita.getByRole('link', { name: 'Abrir gestão' }).click();
  await expect(rita.getByRole('button', { name: /^Opções de Tito/ })).toBeVisible();
  await rita.getByRole('navigation', { name: 'Áreas da gestão' }).getByRole('link', { name: 'Dados' }).click();
  await rita.getByRole('button', { name: 'Excluir comunidade' }).click();
  await rita.getByRole('alertdialog').or(rita.getByRole('dialog')).getByRole('button', { name: 'Excluir comunidade' }).click();
  await expect(rita).toHaveURL(/\/comunidade$/);
  await tito.reload();
  await expect(tito.getByRole('heading', { name: 'Comunidade não encontrada' })).toBeVisible();
});
