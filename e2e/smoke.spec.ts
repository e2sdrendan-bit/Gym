import { test, expect, devices } from '@playwright/test';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', channel: 'chrome' });

test('parcours complet : accueil → check-in → séance avec calibration → fin', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Bienvenue' })).toBeVisible();
  await page.getByLabel('Prénom').fill('Alex');
  await page.getByLabel('Ton gym').fill('Gym test');
  await page.getByRole('button', { name: "C'est parti" }).click();
  await page.screenshot({ path: 'e2e/out/01-today.png' });

  await page.getByRole('button', { name: /Comment ça va/ }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Forme : bonne')).toBeVisible();

  await page.getByRole('button', { name: 'Commencer la séance' }).click();
  await expect(page.getByText('Presse à cuisses')).toBeVisible();
  await expect(page.getByText('ON CHERCHE TA CHARGE')).toBeVisible();
  await page.screenshot({ path: 'e2e/out/02-calibration.png' });
  await page.getByRole('button', { name: 'Trop facile' }).click();
  await page.getByRole('button', { name: /Parfait/ }).click();
  await expect(page.getByText(/Série 2 \/ 2/)).toBeVisible();
  await page.screenshot({ path: 'e2e/out/03-workout.png' });
  await page.getByRole('button', { name: 'Passer', exact: true }).click();
  await page.getByRole('button', { name: 'Valider', exact: true }).click();
  await expect(page.getByText(/Exercice terminé/)).toBeVisible();
  await page.getByRole('button', { name: 'Exercice suivant' }).click();
  await expect(page.getByText('Développé couché haltères')).toBeVisible();

  // Pause puis reprise
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Mettre en pause et quitter' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Reprendre la séance' }).click();
  await expect(page.getByText('Développé couché haltères')).toBeVisible();

  // Terminer maintenant
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'Terminer maintenant' }).click();
  await page.getByRole('button', { name: 'Enregistrer la séance' }).click();
  await expect(page.getByText('Séance terminée aujourd\'hui')).toBeVisible();

  await page.getByRole('button', { name: 'Entraînement' }).click();
  await expect(page.getByText(/Séance 2 · Corps complet B/)).toBeVisible();
  await page.screenshot({ path: 'e2e/out/04-training.png', fullPage: true });
  await page.getByRole('button', { name: 'Progrès' }).click();
  await page.screenshot({ path: 'e2e/out/05-progress.png', fullPage: true });
  await page.getByRole('button', { name: 'Profil' }).click();
  await page.screenshot({ path: 'e2e/out/06-profile.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('séance manquée : raison en un tap, rien ne se double', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Prénom').fill('Alex');
  await page.getByRole('button', { name: "C'est parti" }).click();
  await page.getByRole('button', { name: "Je ne peux pas aujourd'hui" }).click();
  await page.getByRole('button', { name: 'Travail' }).click();
  await expect(page.getByText(/Séance 1 reportée/)).toBeVisible();
  await page.getByRole('button', { name: 'Annuler, je peux finalement' }).click();
  await expect(page.getByRole('button', { name: 'Commencer la séance' })).toBeVisible();
});
