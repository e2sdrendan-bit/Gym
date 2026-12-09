import { test, expect, devices } from '@playwright/test';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', channel: 'chrome' });

test('soirs pris, rappels calendrier, démo vidéo', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByLabel('Prénom').fill('Alex');
  await page.getByLabel('Ton gym').fill('Gym test');
  await page.getByRole('button', { name: "C'est parti" }).click();
  await page.getByRole('button', { name: 'Entraînement' }).click();

  const firstDate = await page.locator('.card', { hasText: 'Séance 1 ·' }).locator('.small').last().textContent();
  const grid = page.locator('.card', { hasText: 'Soirs où tu ne peux pas' }).getByRole('button');
  await expect(grid).toHaveCount(14);
  // Marque tous les jours de la 1re semaine : la séance 1 est repoussée.
  for (let i = 0; i < 7; i++) await grid.nth(i).click();
  await expect(grid.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.card', { hasText: 'Séance 1 ·' }).locator('.small').last()).not.toHaveText(firstDate!);
  await page.screenshot({ path: 'e2e/out/40-soirs.png', fullPage: true });

  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Ajouter au calendrier' }).click();
  const file = await dl;
  const text = await (await file.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8'));
  expect(text).toContain('BEGIN:VCALENDAR');
  expect(text).toContain('SUMMARY:Gym : séance 1');
  expect(text).toContain('TRIGGER:-PT60M');
  expect(text).toContain('bilan de la semaine');

  // Démo vidéo pendant une séance
  await page.getByRole('button', { name: "Aujourd'hui" }).click();
  await page.getByRole('button', { name: /Comment ça va/ }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await page.getByRole('button', { name: 'Commencer la séance' }).click();
  await page.getByText('Comment faire').click();
  const link = page.getByRole('link', { name: /Voir une démo/ });
  await expect(link).toHaveAttribute('href', /youtube\.com\/results\?search_query=Leg%20Press/);
  expect(errors).toEqual([]);
});
