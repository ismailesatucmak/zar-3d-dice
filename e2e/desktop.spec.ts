import { expect, test, type Page } from '@playwright/test';

const lastHistoryFormula = (page: Page) => page.getByTestId('history-item').first().locator('.history-formula');

async function waitDone(page: Page): Promise<void> {
  await expect(page.getByTestId('result')).toHaveAttribute('data-state', 'done', { timeout: 10_000 });
}

/** Moves focus away from inputs, as a user clicking the table would. */
async function blur(page: Page): Promise<void> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

test('two-column layout: table on the left, controls and history on the right', async ({ page }) => {
  await page.goto('/');
  const table = (await page.locator('.table').boundingBox())!;
  const controls = (await page.locator('.controls').boundingBox())!;
  const history = (await page.locator('.history').boundingBox())!;
  expect(controls.x).toBeGreaterThanOrEqual(table.x + table.width - 1);
  expect(history.x).toBeGreaterThanOrEqual(table.x + table.width - 1);
  expect(table.height).toBeGreaterThan(page.viewportSize()!.height * 0.9);
  await expect(page.locator('.shortcut-hint')).toBeVisible();
  await page.screenshot({ path: 'test-results/visual/desktop.png' });
});

test('A, then Enter in the formula box, rolls with advantage', async ({ page }) => {
  await page.goto('/');
  await blur(page);
  await page.keyboard.press('a');
  await expect(page.getByTestId('mod-adv')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('formula').fill('1d20+3');
  await page.getByTestId('formula').press('Enter');
  await waitDone(page);
  await expect(lastHistoryFormula(page)).toHaveText('2d20kh1+3');
});

test('R rerolls the last formula', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('formula').fill('2d6+1');
  await page.getByTestId('formula').press('Enter');
  await waitDone(page);
  await blur(page);
  await page.keyboard.press('r');
  await expect(page.getByTestId('history-item')).toHaveCount(2);
  await expect(lastHistoryFormula(page)).toHaveText('2d6+1');
});

test('/ focuses the formula box without typing a slash', async ({ page }) => {
  await page.goto('/');
  await blur(page);
  await page.keyboard.press('/');
  await expect(page.getByTestId('formula')).toBeFocused();
  await expect(page.getByTestId('formula')).toHaveValue('');
});

test('↑ walks history formulas, ↓ comes back to the typed text', async ({ page }) => {
  await page.goto('/');
  const formula = page.getByTestId('formula');
  for (const f of ['1d4', '1d6', '1d8']) {
    await formula.fill(f);
    await formula.press('Enter');
    await waitDone(page);
  }
  await formula.fill('3d');
  await formula.press('ArrowUp');
  await expect(formula).toHaveValue('1d8');
  await formula.press('ArrowUp');
  await expect(formula).toHaveValue('1d6');
  await formula.press('ArrowDown');
  await expect(formula).toHaveValue('1d8');
  await formula.press('ArrowDown');
  await expect(formula).toHaveValue('3d');
});

test('typing "a" in the formula box does not toggle advantage', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('formula').click();
  await page.keyboard.type('a');
  await expect(page.getByTestId('mod-adv')).toHaveAttribute('aria-pressed', 'false');
});

test('Escape clears the formula box', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('formula').fill('4d6dl1');
  await page.getByTestId('formula').press('Escape');
  await expect(page.getByTestId('formula')).toHaveValue('');
});

test('R during an animation repeats the roll on screen, not the one before', async ({ page }) => {
  await page.goto('/');
  const formula = page.getByTestId('formula');
  await formula.fill('1d4');
  await formula.press('Enter');
  await waitDone(page);
  await formula.fill('20d6');
  await formula.press('Enter');
  await blur(page);
  await page.keyboard.press('r');
  await expect(page.getByTestId('history-item')).toHaveCount(3, { timeout: 15_000 });
  await expect(page.getByTestId('history-item').nth(0).locator('.history-formula')).toHaveText('20d6');
  await expect(page.getByTestId('history-item').nth(1).locator('.history-formula')).toHaveText('20d6');
});

test('a phone held sideways keeps the phone layout', async ({ page }) => {
  await page.setViewportSize({ width: 915, height: 412 });
  await page.goto('/');
  await expect(page.locator('.shortcut-hint')).toBeHidden();
});
