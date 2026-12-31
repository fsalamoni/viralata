/** Criar e excluir um abrigo no celular. Com animal para adoção, a exclusão explica o que falta. */
import { expect, test } from '@playwright/test';
import { acceptTerms, signIn } from './people.mjs';

async function deleteShelter(page) {
  await page.getByRole('button', { name: 'Excluir abrigo' }).click();
  await page.getByRole('button', { name: 'Excluir definitivamente' }).click();
}

test('abrigo com animal não é excluído; abrigo novo é criado e excluído', async ({ page }) => {
  await signIn(page, 'olga');
  await page.goto('/organizacoes/vila-pata/admin?tab=general');
  await acceptTerms(page);
  await deleteShelter(page);
  await expect(page.getByText('Este abrigo ainda tem 1 animal para adoção.')).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  await page.goto('/organizacoes/criar');
  await page.locator('#name').fill('Abrigo Novo');
  await page.getByRole('button', { name: 'Continuar para o Termo de Adesão' }).click();
  const term = page.getByRole('dialog');
  for (let i = 0; i < 3; i += 1) await term.getByRole('checkbox').nth(i).check();
  await term.locator('#single-acc-signature').fill('Olga Prado');
  await term.locator('#single-acc-cpf').fill('529.982.247-25');
  await term.getByRole('button', { name: 'Aceitar DPA e criar abrigo' }).click();
  await expect(page).toHaveURL(/\/organizacoes\/(?!criar)[^/]+\/admin/);
  await page.goto(`${new URL(page.url()).pathname}?tab=general`);
  await deleteShelter(page);
  await expect(page.getByText('Abrigo excluído.')).toBeVisible();
});
