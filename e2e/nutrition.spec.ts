import { test, expect, devices } from '@playwright/test';
import path from 'node:path';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', channel: 'chrome' });

const fx = (f: string) => path.join(import.meta.dirname, 'fixtures', f);

async function onboard(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByLabel('Prénom').fill('Alex');
  await page.getByLabel('Ton gym').fill('Gym test');
  await page.getByRole('button', { name: "C'est parti" }).click();
  await page.getByRole('button', { name: 'Nutrition' }).click();
}

test('journal : recherche, favori, réajout rapide', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await onboard(page);
  await page.getByRole('button', { name: /Ajouter ce que j/ }).click();
  await page.getByRole('button', { name: /Chercher/ }).click();
  await page.getByPlaceholder(/poulet, banane/).fill('banane');
  await page.getByRole('button', { name: /^Banane/ }).click();
  await expect(page.getByText(/107 kcal/)).toBeVisible();
  await page.getByRole('button', { name: 'Ajouter au journal' }).click();
  await expect(page.getByText(/Banane/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Favori' }).first().click();
  await page.getByRole('button', { name: /Ajouter ce que j/ }).click();
  await page.getByRole('button', { name: /★ Banane/ }).click();
  await expect(page.locator('.card', { hasText: 'Banane' })).toHaveCount(2);
  await page.getByText('Détail : sucres, sodium').click();
  await expect(page.locator('button', { hasText: 'Potassium' })).toContainText('864'); // 2 × 120 g × 360 mg/100 g
  await page.locator('button', { hasText: 'Sodium' }).click();
  await expect(page.getByText(/Apport à ne pas dépasser/)).toBeVisible();
  await page.screenshot({ path: 'e2e/out/15-detail.png', fullPage: true });
  await page.screenshot({ path: 'e2e/out/10-journal.png' });
  expect(errors).toEqual([]);
});

test('étiquette lue sur le téléphone (OCR local)', async ({ page }) => {
  test.setTimeout(120_000);
  const external: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['localhost', '127.0.0.1'].includes(u.hostname)) external.push(r.url());
  });
  await onboard(page);
  await page.getByRole('button', { name: /Ajouter ce que j/ }).click();
  await page.locator('label', { hasText: 'Étiquette' }).locator('input').setInputFiles(fx('etiquette.jpg'));
  await expect(page.getByPlaceholder('Nom du produit')).toBeVisible({ timeout: 90_000 });
  await page.screenshot({ path: 'e2e/out/11-etiquette.png' });
  const nums = page.locator('.grid2 input');
  await expect(nums.nth(0)).toHaveValue('130');
  await expect(nums.nth(1)).toHaveValue('17');
  await expect(nums.nth(2)).toHaveValue('7');
  await expect(nums.nth(3)).toHaveValue('3');
  await page.getByPlaceholder('Nom du produit').fill('Yogourt test');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: 'Ajouter au journal' }).click();
  await expect(page.locator('.card', { hasText: 'Yogourt test' })).toBeVisible();
  expect(external).toEqual([]); // aucune requête hors de l'app
});

test('code-barres lu sur photo puis Open Food Facts (après consentement)', async ({ page }) => {
  let offCalls = 0;
  await page.route('https://world.openfoodfacts.org/**', async (route) => {
    offCalls++;
    expect(route.request().url()).toContain('0060383667894');
    await route.fulfill({ json: { status: 1, product: { product_name_fr: 'Barre test', serving_quantity: 40, nutriments: { 'energy-kcal_100g': 400, proteins_100g: 25, carbohydrates_100g: 45, fat_100g: 12, fiber_100g: 5 } } } });
  });
  await onboard(page);
  await page.getByRole('button', { name: /Ajouter ce que j/ }).click();
  await page.locator('label', { hasText: 'Code-barres' }).locator('input').setInputFiles(fx('code-barres.jpg'));
  await expect(page.getByPlaceholder('Chiffres du code-barres')).toHaveValue('0060383667894');
  expect(offCalls).toBe(0); // rien n'est envoyé avant le consentement
  await page.getByRole('button', { name: 'Oui, chercher' }).click();
  await expect(page.getByText('160 kcal', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ajouter au journal' }).click();
  await expect(page.locator('.card', { hasText: 'Barre test' })).toBeVisible();
  // 2e fois : trouvé sur le téléphone, sans requête
  await page.getByRole('button', { name: /Ajouter ce que j/ }).click();
  await page.getByRole('button', { name: 'Taper un code-barres' }).click();
  await page.getByPlaceholder('Chiffres du code-barres').fill('0060383667894');
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(page.getByText('160 kcal', { exact: true })).toBeVisible();
  expect(offCalls).toBe(1);
});

test('photo de repas : Gemini avec clé, sinon estimation', async ({ page }) => {
  let sent = 0;
  await page.route('https://generativelanguage.googleapis.com/**', async (route) => {
    sent++;
    const body = route.request().postDataJSON();
    expect(route.request().headers()['x-goog-api-key']).toBe('CLE-FICTIVE-POUR-TEST-1234567890');
    expect(body.contents[0].parts[0].inline_data.mime_type).toBe('image/jpeg');
    const text = JSON.stringify({ is_food: true, dish: 'Poulet et riz', items: [{ name: 'Poulet', grams: 150, kcal: 248, protein: 46, carbs: 0, fat: 5, fiber: 0 }, { name: 'Riz', grams: 200, kcal: 260, protein: 5, carbs: 56, fat: 1, fiber: 1 }], confidence: 'moyenne', note: 'Huile de cuisson incertaine.' });
    await route.fulfill({ json: { candidates: [{ content: { parts: [{ text }] } }] } });
  });
  await onboard(page);
  // Sans clé : estimation manuelle
  await page.getByRole('button', { name: /Ajouter ce que j/ }).click();
  await page.locator('label', { hasText: 'Photo du repas' }).locator('input').setInputFiles(fx('etiquette.jpg'));
  await expect(page.getByText(/ajoute ta clé Gemini/)).toBeVisible();
  await page.getByLabel('Type de repas').selectOption('pizza');
  await page.getByRole('button', { name: /Utiliser cette estimation/ }).click();
  await page.getByRole('button', { name: 'Ajouter au journal' }).click();
  await expect(page.locator('.card', { hasText: 'Pizza' })).toBeVisible();
  expect(sent).toBe(0);
  // Avec clé
  await page.getByRole('button', { name: 'Profil' }).click();
  await page.getByPlaceholder('Clé API Gemini').fill('CLE-FICTIVE-POUR-TEST-1234567890');
  await page.getByRole('button', { name: 'Enregistrer la clé' }).click();
  await expect(page.getByText(/Clé enregistrée sur ce téléphone/)).toBeVisible();
  await page.getByRole('button', { name: 'Nutrition' }).click();
  await page.getByRole('button', { name: /Ajouter ce que j/ }).click();
  await page.locator('label', { hasText: 'Photo du repas' }).locator('input').setInputFiles(fx('etiquette.jpg'));
  await expect(page.getByText(/Google peut utiliser/)).toBeVisible();
  expect(sent).toBe(0); // pas d'envoi avant d'appuyer
  await page.getByRole('button', { name: 'Analyser avec Gemini' }).click();
  await expect(page.getByText('508 kcal')).toBeVisible();
  await page.getByLabel('Grammes de Riz').fill('100');
  await expect(page.getByText('378 kcal')).toBeVisible();
  await page.screenshot({ path: 'e2e/out/12-photo-ia.png' });
  await page.getByRole('button', { name: 'Ajouter au journal' }).click();
  await page.getByRole('button', { name: 'Ajouter au journal' }).click();
  await expect(page.locator('.card', { hasText: 'Poulet et riz' })).toBeVisible();
  expect(sent).toBe(1);
});

test('plan de repas, remplacement et épicerie', async ({ page }) => {
  await onboard(page);
  await page.getByRole('button', { name: 'Repas', exact: true }).click();
  await expect(page.getByText('Déjeuner', { exact: true })).toBeVisible();
  const firstName = await page.locator('.card').filter({ hasText: 'Déjeuner' }).locator('div[style*="font-weight: 600"]').first().textContent();
  await page.getByRole('button', { name: 'Remplacer' }).first().click();
  await expect(page.locator('.card').filter({ hasText: 'Déjeuner' }).locator('div[style*="font-weight: 600"]').first()).not.toHaveText(firstName!);
  await page.screenshot({ path: 'e2e/out/13-repas.png' });
  await page.getByRole('button', { name: 'Épicerie' }).click();
  await expect(page.getByText('Consommé cette semaine')).toBeVisible();
  await page.getByRole('button', { name: 'Dans le panier' }).first().click();
  await page.screenshot({ path: 'e2e/out/14-epicerie.png', fullPage: true });
});
