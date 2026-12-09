import { test, expect, devices } from '@playwright/test';
test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', channel: 'chrome' });

test('passer tous les exercices jusqu’au dernier puis terminer', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message + '\n' + e.stack));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  await page.getByLabel('Prénom').fill('Alex');
  await page.getByRole('button', { name: "C'est parti" }).click();
  await page.getByRole('button', { name: 'Commencer la séance' }).click();
  await expect(page.getByText('Presse à cuisses')).toBeVisible();
  for (let i = 0; i < 7; i++) {
    const skip = page.getByRole('button', { name: 'Passer cet exercice' });
    if (!(await skip.isVisible().catch(() => false))) break;
    await skip.click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `e2e/out/skip-${i}.png` });
  }
  console.log(errors.join('\n'));
  await expect(page.getByText(/terminée/)).toBeVisible();
});

test('reprise après fermeture sur l’écran de fin : pas d’écran noir', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Prénom').fill('Alex');
  await page.getByRole('button', { name: "C'est parti" }).click();
  await page.getByRole('button', { name: 'Commencer la séance' }).click();
  await expect(page.getByText('Presse à cuisses')).toBeVisible();
  for (let i = 0; i < 6; i++) {
    await page.getByRole('button', { name: 'Passer cet exercice' }).click();
    await page.waitForTimeout(150);
  }
  await expect(page.getByText('Bien joué.')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Reprendre la séance' }).click();
  await expect(page.getByText('Bien joué.')).toBeVisible();
  await page.getByRole('button', { name: 'Enregistrer la séance' }).click();
  await expect(page.getByText(/Séance terminée/)).toBeVisible();
});
