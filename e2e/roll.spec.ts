import { expect, test, type Page } from '@playwright/test';

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const total = (page: Page) => page.getByTestId('total');
const formula = (page: Page) => page.getByTestId('formula');

async function rollAndWait(page: Page) {
  await page.getByTestId('roll').click();
  await expect(page.getByTestId('result')).toHaveAttribute('data-state', 'done', { timeout: 10_000 });
}

test('rolls a typed formula', async ({ page }) => {
  await formula(page).fill('3d6+3');
  await rollAndWait(page);
  const value = Number(await total(page).textContent());
  expect(value).toBeGreaterThanOrEqual(6);
  expect(value).toBeLessThanOrEqual(21);
  const parts = page.getByTestId('breakdown').locator('.part');
  await expect(parts.first()).toHaveText('3d6');
  await expect(parts.last()).toHaveText('3');
  await expect(page.getByTestId('breakdown').locator('.part-normal, .part-exploded')).toHaveCount(4);
  await page.screenshot({ path: 'test-results/roll-3d6.png' });
});

test('dice buttons build formula', async ({ page }) => {
  await page.getByTestId('die-6').click();
  await page.getByTestId('die-6').click();
  await page.getByTestId('die-20').click();
  await expect(formula(page)).toHaveValue('2d6+1d20');
});

test('shows error for bad formula', async ({ page }) => {
  await formula(page).fill('2d6+abc');
  await page.getByTestId('roll').click();
  await expect(page.getByTestId('error')).toBeVisible();
  await expect(page.getByTestId('error').locator('mark')).toHaveText('abc');
  await expect(total(page)).toHaveText('—');
  await formula(page).fill('2d6');
  await expect(page.getByTestId('error')).toBeHidden();
});

test('enter key rolls', async ({ page }) => {
  await formula(page).fill('1d20');
  await formula(page).press('Enter');
  await expect(page.getByTestId('result')).toHaveAttribute('data-state', 'done', { timeout: 10_000 });
});

test('rapid double tap shows only latest', async ({ page }) => {
  await formula(page).fill('1d20');
  await page.getByTestId('roll').click();
  await page.getByTestId('roll').click();
  await expect(page.getByTestId('result')).toHaveAttribute('data-state', 'done', { timeout: 10_000 });
  await expect(page.getByTestId('history-item')).toHaveCount(2);
  const latest = await page.getByTestId('history-item').first().getAttribute('data-total');
  await expect(total(page)).toHaveText(latest!);
});

test('history replays', async ({ page }) => {
  await formula(page).fill('2d8+1');
  await rollAndWait(page);
  await formula(page).fill('');
  await page.getByTestId('history-item').first().click();
  await expect(formula(page)).toHaveValue('2d8+1');
  await expect(page.getByTestId('history-item')).toHaveCount(2);
});

test('clear button empties the formula', async ({ page }) => {
  await formula(page).fill('2d8+1');
  await page.getByTestId('clear').click();
  await expect(formula(page)).toHaveValue('');
});
