/**
 * Doações pelo celular: a equipe abre a campanha, a pessoa envia o comprovante,
 * a equipe confirma e o valor aparece na campanha, nas contas e no aviso.
 */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

test('campanha, comprovante e confirmação', async ({ browser }) => {
  const equipe = await browser.newPage();
  await signIn(equipe, 'ugo');
  await equipe.goto('/organizacoes/abrigo-sol/admin?tab=donations');
  await acceptTerms(equipe);
  await equipe.getByRole('button', { name: 'Nova campanha' }).click();
  await equipe.getByLabel('Nome da campanha').fill('Ração de janeiro');
  await equipe.getByLabel('Meta (R$)').fill('200');
  await equipe.getByLabel('Chave PIX').fill('doe@abrigosol.org');
  await equipe.getByRole('button', { name: 'Abrir campanha' }).click();
  await expect(equipe.getByRole('heading', { name: 'Ração de janeiro' })).toBeVisible();

  const doadora = await browser.newPage();
  await signIn(doadora, 'fabi');
  await doadora.goto('/organizacoes/abrigo-sol?tab=donations');
  await acceptTerms(doadora);
  await doadora.getByRole('button', { name: 'Já doei, enviar comprovante' }).click();
  await doadora.getByLabel('Quanto você doou (R$)').fill('50,00');
  await doadora.locator('#r_file').setInputFiles('public/pwa-192.png');
  await doadora.getByRole('checkbox', { name: /Li e aceito/ }).check();
  await doadora.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(doadora.getByText(/espera o abrigo conferir/)).toBeVisible();

  await equipe.reload();
  await equipe.getByRole('button', { name: 'Chegou', exact: true }).click();
  await expect(equipe.getByLabel('Quanto chegou (R$)')).toHaveValue('50,00');
  await equipe.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(equipe.getByText('(25%)')).toBeVisible();
  await equipe.goto('/organizacoes/abrigo-sol/admin?tab=finance');
  await expect(equipe.getByText('Campanha: Ração de janeiro')).toBeVisible();

  await doadora.reload();
  await expect(doadora.getByText(/O abrigo confirmou sua doação de R\$\s50,00/)).toBeVisible();
  await doadora.getByRole('button', { name: /^Notificações/ }).click();
  await expect(doadora.getByText('Doação confirmada')).toBeVisible();
});
