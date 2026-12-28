import { expect, test } from '@playwright/test';

test('debug d20 rolls and reports the shown value', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?debug=d20');
  await expect(page.locator('body')).toHaveAttribute('data-last-shown', /^([1-9]|1[0-9]|20)$/, { timeout: 15_000 });
  await page.screenshot({ path: 'test-results/debug-d20.png' });
  console.log('lastShown', await page.locator('body').getAttribute('data-last-shown'));
  expect(errors).toEqual([]);
});
