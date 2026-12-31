/** Evento da equipe: uma pessoa cria com duas datas e a outra responde se vai em cada uma. */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('criar evento, incluir outra data e responder presença', async ({ browser }) => {
  const noa = await browser.newPage();
  await signIn(noa, 'noa');
  await noa.goto('/organizacoes/abrigo-sol/eventos');
  await acceptTerms(noa);
  await noa.getByRole('button', { name: 'Criar evento' }).click();
  await noa.getByLabel('Nome do evento').fill('Mutirão de banho');
  await noa.getByLabel('Data e hora').fill('2030-03-09T09:00');
  await noa.getByLabel('Local').fill('Pátio do abrigo');
  await noa.getByRole('dialog').getByRole('button', { name: 'Criar evento' }).click();
  await expect(noa.getByRole('heading', { name: 'Mutirão de banho' })).toBeVisible();
  await noa.getByRole('button', { name: 'Outra data' }).click();
  await noa.getByLabel('Data e hora').fill('2030-03-10T14:00');
  await noa.getByRole('button', { name: 'Salvar data' }).click();
  await expect(noa.getByRole('group', { name: 'Sua presença' })).toHaveCount(2);

  const bel = await browser.newPage();
  await signIn(bel, 'bel');
  await bel.goto('/organizacoes/abrigo-sol/eventos');
  await acceptTerms(bel);
  await bel.getByRole('link', { name: /Mutirão de banho/ }).click();
  const sunday = bel.getByRole('article').filter({ hasText: '14:00' });
  await sunday.getByRole('button', { name: 'Vou', exact: true }).click();
  await expect(sunday).toContainText('Bel Mota');

  // Mudou de ideia: a resposta troca, não soma.
  await sunday.getByRole('button', { name: 'Não vou' }).click();
  await expect(sunday).toContainText('Ninguém confirmou ainda.');
  await expect(sunday.getByRole('button', { name: 'Não vou' })).toHaveAttribute('aria-pressed', 'true');
  await sunday.getByRole('button', { name: 'Vou', exact: true }).click();

  await noa.reload();
  await expect(noa.getByRole('article').filter({ hasText: '14:00' })).toContainText('Bel Mota');
  await expect(noa.getByRole('article').filter({ hasText: '09:00' })).toContainText('Ninguém confirmou ainda.');
});
