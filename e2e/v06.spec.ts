import { test, expect, devices } from '@playwright/test';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', channel: 'chrome' });

test('séance sans matériel et plan cola', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByLabel('Prénom').fill('Alex');
  await page.getByLabel('Ton gym').fill('Gym test');
  await page.getByRole('button', { name: "C'est parti" }).click();

  // Plan cola
  await page.getByLabel('Canettes par jour actuellement').fill('3');
  await page.getByRole('button', { name: 'Commencer le plan' }).click();
  await expect(page.getByText('/ 3 max aujourd’hui')).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: '+ 1 canette' }).click();
  await expect(page.getByText(/Une de plus que prévu/)).toBeVisible();
  await page.getByRole('button', { name: 'Retirer une canette' }).click();
  await page.screenshot({ path: 'e2e/out/30-cola.png' });
  await page.getByRole('button', { name: 'Nutrition' }).click();
  await expect(page.locator('.card', { hasText: '1 canette de cola' })).toHaveCount(3);

  // Séance sans matériel : ne compte pas dans la file du gym
  await page.getByRole('button', { name: 'Entraînement' }).click();
  await page.getByRole('button', { name: /Séance sans matériel/ }).click();
  await page.getByRole('button', { name: /Express 15 min/ }).click();
  await expect(page.getByText('Pompes', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'e2e/out/31-sans-materiel.png' });
  for (const [ex, set] of [[1, 2], [2, 1], [2, 2], [3, 1], [3, 2], [4, 1], [4, 2]]) {
    await page.getByRole('button', { name: 'Valider la série' }).click();
    await expect(page.getByText(`Exercice ${ex} / 4`)).toBeVisible();
    await expect(page.getByText(new RegExp(`Série ${set} / 2`))).toBeVisible();
  }
  await page.getByRole('button', { name: 'Passer', exact: true }).click();
  await page.getByRole('button', { name: 'Valider la série' }).click();
  await expect(page.getByText('Séance faite 👊')).toBeVisible();
  await page.getByRole('button', { name: 'Terminer' }).click();
  await page.getByRole('button', { name: "Aujourd'hui" }).click();
  await expect(page.getByText(/Séance 1 ·/)).toBeVisible();
  expect(errors).toEqual([]);
});
