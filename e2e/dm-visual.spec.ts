import { expect, test } from '@playwright/test';

// Screenshots for a human look at the Faz 3 controls, plus a layout guard for phone height.

const SAVED = [
  { id: 'a', name: 'Goblin saldırısı', formula: '1d20+4' },
  { id: 'b', name: 'Ateş topu', formula: '8d6' },
  { id: 'c', name: 'Uzun kılıç', formula: '1d8+3' },
  { id: 'd', name: 'Sinsi saldırı', formula: '3d6' },
];

test.beforeEach(async ({ page }) => {
  await page.addInitScript((saved) => {
    localStorage.setItem('zar.saved.v1', saved);
    localStorage.setItem(
      'zar.history.v1',
      JSON.stringify([
        { formula: '2d20kh1+5', total: 21, at: Date.now() },
        { formula: '8d6', total: 30, at: Date.now() },
      ]),
    );
  }, JSON.stringify(SAVED));
});

test('main screen keeps the table at least 38% tall and history visible', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('mod-adv').click();
  await page.getByTestId('mod-crit').click();
  const viewport = page.viewportSize()!;
  const table = (await page.locator('.table').boundingBox())!;
  expect(table.height / viewport.height).toBeGreaterThanOrEqual(0.38);
  await expect(page.getByTestId('history-item').first()).toBeInViewport();
  await page.screenshot({ path: 'test-results/visual/dm-main.png' });
});

test('saved-roll editor', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Goblin saldırısı/ }).click({ button: 'right' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/visual/dm-editor.png' });
});

test('settings switches', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('settings').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/visual/dm-settings.png' });
});
