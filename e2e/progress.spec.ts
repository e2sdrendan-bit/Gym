import { test, expect, devices } from '@playwright/test';
import path from 'node:path';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', channel: 'chrome' });

test('suppléments, mensurations, photos et bilans', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const external: string[] = [];
  page.on('request', (r) => { const u = r.url(); if (/^https?:/.test(u) && !/localhost|127\.0\.0\.1/.test(new URL(u).hostname)) external.push(u); });
  await page.goto('/');
  await page.getByLabel('Prénom').fill('Alex');
  await page.getByLabel('Ton gym').fill('Gym test');
  await page.getByRole('button', { name: "C'est parti" }).click();

  // Suppléments
  await page.getByRole('button', { name: 'Nutrition' }).click();
  await page.getByRole('button', { name: /Supplé/ }).click();
  await page.getByText('Créatine monohydrate').click();
  await expect(page.getByText(/3–5 g par jour/)).toBeVisible();
  await page.getByRole('button', { name: /J’en prends/ }).click();
  await page.screenshot({ path: 'e2e/out/20-supplements.png' });
  await page.getByRole('button', { name: "Aujourd'hui" }).click();
  await page.getByRole('button', { name: 'Créatine monohydrate' }).click();
  await expect(page.getByRole('button', { name: '✓ Créatine monohydrate' })).toBeVisible();

  // Mensurations + photo
  await page.getByRole('button', { name: 'Progrès' }).click();
  await page.getByRole('button', { name: 'Corps' }).click();
  await page.getByPlaceholder('Poids du matin (lb)').fill('154');
  await page.getByRole('button', { name: 'Ajouter' }).click();
  await page.getByRole('button', { name: 'Mesurer' }).click();
  await page.getByLabel(/Épaules/).fill('112');
  await page.getByLabel(/Taille/).fill('78');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('112 cm')).toBeVisible();
  await page.locator('label', { hasText: '+ Photo' }).locator('input').setInputFiles(path.join(import.meta.dirname, 'fixtures', 'etiquette.jpg'));
  await page.locator('label', { hasText: '+ Photo' }).locator('input').setInputFiles(path.join(import.meta.dirname, 'fixtures', 'code-barres.jpg'));
  await expect(page.getByAltText(/Dernière, face/)).toBeVisible();
  await page.screenshot({ path: 'e2e/out/21-corps.png', fullPage: true });
  await page.reload();
  await page.getByRole('button', { name: 'Progrès' }).click();
  await page.getByRole('button', { name: 'Corps' }).click();
  await expect(page.getByAltText(/Première, face/)).toBeVisible(); // les photos survivent au rechargement

  // Bilans
  await page.getByRole('button', { name: 'Bilans' }).click();
  await expect(page.getByText('À retenir')).toBeVisible();
  await page.getByRole('button', { name: '4 semaines' }).click();
  await expect(page.getByText(/Suppléments : \d+ %/)).toBeVisible();
  await page.screenshot({ path: 'e2e/out/22-bilan.png', fullPage: true });
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});
