import { expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** A tela aberta não tem falha grave de acessibilidade, no tema claro nem no escuro. */
export async function expectReadable(page) {
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme });
    if (colorScheme === 'dark') await page.reload();
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    // Percorre a página: parte dela só aparece ao rolar, com animação.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        window.scrollTo(0, y);
        await new Promise((done) => { setTimeout(done, 60); });
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1200);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = violations.filter((v) => ['critical', 'serious'].includes(v.impact))
      .map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
    expect(serious, `${page.url()} no tema ${colorScheme}`).toEqual([]);
  }
}
