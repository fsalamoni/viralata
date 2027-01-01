/**
 * Equipe e voluntários pelo celular: a administração manda o link, a pessoa
 * entra, recebe só o acesso a voluntários e cuida de quem ajuda no abrigo. A
 * voluntária volta sozinha da pausa.
 */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('convite por link, acesso a voluntários e pausa', async ({ browser }) => {
  const nara = await browser.newPage();
  await signIn(nara, 'nara');
  await nara.goto('/organizacoes/abrigo-sol/admin?tab=team');
  await acceptTerms(nara);
  await nara.getByRole('button', { name: 'Criar convite' }).click();
  const code = await nara.getByText(/^[A-Z0-9]{8}$/).textContent();

  const teo = await browser.newPage();
  await signIn(teo, 'teo');
  await teo.goto(`/entrar/abrigo?codigo=${code}`);
  await acceptTerms(teo);
  await teo.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(teo.getByText('Você já faz parte da equipe.')).toBeVisible();

  await nara.reload();
  await nara.locator('summary', { hasText: 'Teo Dias' }).click();
  await nara.getByRole('button', { name: 'Ajustar ponto a ponto' }).click();
  await nara.getByRole('checkbox', { name: /^Voluntários/ }).click();
  await expect(nara.getByText('Cuida de: voluntários')).toBeVisible();

  await teo.goto('/organizacoes/abrigo-sol/admin?tab=roster');
  await teo.locator('summary', { hasText: 'Lia Rocha' }).click();
  await teo.getByRole('button', { name: 'Pausar' }).click();
  await expect(teo.getByText('Pausado', { exact: true })).toBeVisible();
  // A barra de baixo só mostra o que a pessoa pode abrir.
  const bar = teo.getByRole('navigation', { name: 'Navegação inferior (mobile)' });
  await expect(bar.getByRole('link')).toHaveText(['Início', 'Voluntários', 'Tarefas']);

  const lia = await browser.newPage();
  await signIn(lia, 'lia');
  await lia.goto('/perfil/voluntario');
  await lia.getByRole('button', { name: 'Só os essenciais' }).click();
  await lia.getByRole('button', { name: 'Voltar a ajudar' }).click();
  await expect(lia.getByText('Inscrição ativa')).toBeVisible();
});
