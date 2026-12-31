/**
 * Mural do abrigo: quem cuida da comunicação publica, guarda rascunho, oculta
 * um comentário e exclui; o público curte, comenta e só vê o que está no ar.
 */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('publicar, comentar, ocultar e excluir', async ({ browser }) => {
  const duda = await browser.newPage();
  await signIn(duda, 'duda');
  await duda.goto('/organizacoes/abrigo-sol/admin?tab=feed');
  await acceptTerms(duda);
  const write = async (title, button) => {
    await duda.getByRole('button', { name: 'Nova publicação' }).click();
    await duda.getByLabel('Título (opcional)').fill(title);
    await duda.getByLabel('Mensagem').fill('Das 9h às 13h, na praça.');
    await duda.getByRole('button', { name: button, exact: true }).click();
    await expect(duda.getByRole('article').filter({ hasText: title })).toBeVisible();
  };
  await write('Feira de adoção', 'Publicar');
  await write('Ideia para janeiro', 'Salvar rascunho');

  const ivo = await browser.newPage();
  await signIn(ivo, 'ivo');
  await ivo.goto('/organizacoes/abrigo-sol?tab=feed');
  await acceptTerms(ivo);
  const post = ivo.getByRole('article').filter({ hasText: 'Feira de adoção' });
  await post.getByRole('button', { name: /^Curtir/ }).click();
  await post.getByRole('button', { name: /^Comentários/ }).click();
  await post.getByLabel('Seu comentário').fill('Vou levar minha irmã!');
  await post.getByRole('button', { name: 'Comentar', exact: true }).click();
  await expect(post.getByText('Vou levar minha irmã!')).toBeVisible();
  await expect(ivo.getByText('Ideia para janeiro')).toHaveCount(0);

  await duda.reload();
  const mine = duda.getByRole('article').filter({ hasText: 'Feira de adoção' });
  await mine.getByRole('button', { name: /^Comentários, 1/ }).click();
  await mine.getByRole('button', { name: 'Ocultar' }).click();
  await expect(mine.getByText('oculto do público')).toBeVisible();

  const visitor = await browser.newPage();
  await visitor.goto('/organizacoes/abrigo-sol?tab=feed');
  const seen = visitor.getByRole('article').filter({ hasText: 'Feira de adoção' });
  await seen.getByRole('button', { name: /^Comentários/ }).click();
  await expect(seen.getByText('Entre para comentar')).toBeVisible();
  await expect(seen.getByText('Vou levar minha irmã!')).toHaveCount(0);

  // Publicação com curtida e comentário também sai.
  await duda.getByRole('button', { name: 'Opções de Feira de adoção' }).click();
  await duda.getByRole('menuitem', { name: 'Excluir' }).click();
  await duda.getByRole('button', { name: 'Excluir', exact: true }).click();
  await expect(mine).toHaveCount(0);
});
