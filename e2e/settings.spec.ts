import { expect, test } from '@playwright/test';

test('opening settings shows all 6 themes and 5 surfaces', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('settings').click();
  const sheet = page.getByTestId('settings-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-testid^="theme-"]')).toHaveCount(6);
  await expect(sheet.locator('[data-testid^="surface-"]')).toHaveCount(5);
  await expect(page.getByTestId('theme-klasik')).toHaveAttribute('aria-pressed', 'true');
});

test('choosing a theme applies at once and survives reload', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('settings').click();
  await page.getByTestId('theme-yakut').click();
  await expect(page.locator('#app')).toHaveAttribute('data-dice-theme', 'yakut');
  await expect(page.getByTestId('theme-yakut')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-dice-theme', 'yakut');
});

test('choosing a surface applies at once and survives reload', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('settings').click();
  await page.getByTestId('surface-ahsap').click();
  await expect(page.locator('#app')).toHaveAttribute('data-surface', 'ahsap');
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-surface', 'ahsap');
});

test('the sheet closes with the close button and Escape', async ({ page }) => {
  await page.goto('/');
  const sheet = page.getByTestId('settings-sheet');
  await page.getByTestId('settings').click();
  await page.getByTestId('settings-close').click();
  await expect(sheet).toBeHidden();
  await page.getByTestId('settings').click();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('rolling still works after changing theme', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('settings').click();
  await page.getByTestId('theme-kristal').click();
  await page.getByTestId('surface-tas').click();
  await page.getByTestId('settings-close').click();
  await page.getByTestId('formula').fill('3d6');
  await page.getByTestId('roll').click();
  await expect(page.getByTestId('result')).toHaveAttribute('data-state', 'done', { timeout: 10_000 });
  expect(errors).toEqual([]);
});

test('corrupt saved settings fall back to defaults', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('zar.settings.v1', '{bozuk'));
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-dice-theme', 'klasik');
  await expect(page.locator('#app')).toHaveAttribute('data-surface', 'kece');
});
