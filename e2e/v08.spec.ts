import { test, expect, devices } from '@playwright/test';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', channel: 'chrome' });

test('vérification de l’appareil et rapport', async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.route('https://world.openfoodfacts.org/**', (r) => r.fulfill({ json: { status: 1, product: { product_name: 'Test', nutriments: { 'energy-kcal_100g': 500, proteins_100g: 6 } } } }));
  await page.goto('/');
  await page.getByLabel('Prénom').fill('Alex');
  await page.getByLabel('Ton gym').fill('Gym test');
  await page.getByRole('button', { name: "C'est parti" }).click();
  await page.getByRole('button', { name: /Vérifie-le/ }).click();
  await page.getByRole('button', { name: 'Lancer la vérification' }).click();
  await expect(page.getByRole('button', { name: 'Copier le rapport' })).toBeVisible({ timeout: 100_000 });
  for (const label of ['Base de données du téléphone', 'Lecture de code-barres', 'Lecture d’étiquette (hors ligne)', 'Chiffrement des sauvegardes']) {
    await expect(page.locator('.card', { hasText: label }).locator('[aria-label="ok"]')).toBeVisible();
  }
  await page.getByRole('button', { name: 'Tester Open Food Facts' }).click();
  await expect(page.locator('.card', { hasText: 'Open Food Facts (en ligne)' })).toContainText('répond');
  await page.screenshot({ path: 'e2e/out/50-diagnostic.png', fullPage: true });
  await page.getByRole('button', { name: 'Copier le rapport' }).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('✅ Lecture de code-barres');
  await page.getByRole('button', { name: 'Fermer' }).click();
  await expect(page.getByRole('button', { name: /Vérifie-le/ })).toHaveCount(0);
});
