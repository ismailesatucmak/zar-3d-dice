import { expect, test, type Page } from '@playwright/test';

// Produces screenshots for a human look at every theme and surface; nothing is compared automatically.

const THEMES = ['klasik', 'yakut', 'obsidyen', 'mermer', 'kemik', 'kristal'];
const SURFACES = ['kece', 'ahsap', 'tas', 'deri', 'parsomen'];

async function pick(page: Page, testId: string): Promise<void> {
  await page.getByTestId('settings').click();
  await page.getByTestId(testId).click();
  await page.getByTestId('settings-close').click();
}

async function roll(page: Page, formula: string): Promise<void> {
  await page.getByTestId('formula').fill(formula);
  await page.getByTestId('roll').click();
  await expect(page.getByTestId('result')).toHaveAttribute('data-state', 'done', { timeout: 15_000 });
}

test('settings sheet look', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('settings').click();
  await page.waitForTimeout(400); // let the slide-in finish
  await page.screenshot({ path: 'test-results/visual/sheet.png' });
});

for (const theme of THEMES) {
  test(`theme ${theme}`, async ({ page }) => {
    await page.goto('/');
    await pick(page, `theme-${theme}`);
    await roll(page, '1d4+1d6+1d8+1d10+1d12+1d20');
    await page.screenshot({ path: `test-results/visual/theme-${theme}.png` });
  });
}

for (const surface of SURFACES) {
  test(`surface ${surface}`, async ({ page }) => {
    await page.goto('/');
    await pick(page, `surface-${surface}`);
    await page.waitForTimeout(500); // texture load
    await roll(page, '3d20');
    await page.screenshot({ path: `test-results/visual/surface-${surface}.png` });
  });
}
