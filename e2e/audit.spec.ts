import { test, expect, devices } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', channel: 'chrome' });

test('accessibilité (axe) et CSP sur tous les écrans', async ({ page }) => {
  const csp: string[] = [];
  page.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text()); });
  await page.goto('/');
  const check = async (name: string) => {
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${name}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target}`)).toEqual([]);
  };
  await check('accueil');
  await page.getByLabel('Prénom').fill('Alex');
  await page.getByLabel('Ton gym').fill('Gym test');
  await page.getByRole('button', { name: "C'est parti" }).click();
  await check('aujourd’hui');
  for (const tab of ['Entraînement', 'Nutrition', 'Progrès', 'Profil']) {
    await page.getByRole('button', { name: tab }).click();
    await check(tab);
  }
  await page.getByRole('button', { name: 'Nutrition' }).click();
  for (const sub of ['Repas', 'Épicerie', /Supplé/]) {
    await page.getByRole('button', { name: sub, exact: typeof sub === 'string' }).click();
    await check(String(sub));
  }
  expect(csp).toEqual([]);
});

test('hors ligne : l’app se rouvre et fonctionne sans réseau', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload(); // la page est maintenant contrôlée par le service worker
  await page.getByLabel('Prénom').fill('Alex');
  await page.getByLabel('Ton gym').fill('Gym test');
  await page.getByRole('button', { name: "C'est parti" }).click();
  await expect(page.getByRole('button', { name: 'Nutrition' })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Nutrition' })).toBeVisible();
  await page.getByRole('button', { name: 'Nutrition' }).click();
  await page.getByRole('button', { name: /Ajouter ce que j/ }).click();
  await page.getByRole('button', { name: /Chercher/ }).click();
  await page.getByPlaceholder(/poulet, banane/).fill('riz');
  await page.getByRole('button', { name: /^Riz blanc/ }).click();
  await page.getByRole('button', { name: 'Ajouter au journal' }).click();
  await expect(page.locator('.card', { hasText: 'Riz blanc' })).toBeVisible();
  await context.setOffline(false);
});
