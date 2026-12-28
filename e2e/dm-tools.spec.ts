import { expect, test, type Page } from '@playwright/test';

async function rollFormula(page: Page, formula: string): Promise<void> {
  await page.getByTestId('formula').fill(formula);
  await page.getByTestId('roll').click();
}

async function waitDone(page: Page): Promise<void> {
  await expect(page.getByTestId('result')).toHaveAttribute('data-state', 'done', { timeout: 10_000 });
}

const lastHistoryFormula = (page: Page) => page.getByTestId('history-item').first().locator('.history-formula');

test.describe('roll modifiers', () => {
  test('advantage turns 1d20+5 into 2d20kh1+5 and switches itself off', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('mod-adv').click();
    await expect(page.getByTestId('mod-adv')).toHaveAttribute('aria-pressed', 'true');
    await rollFormula(page, '1d20+5');
    await waitDone(page);
    await expect(lastHistoryFormula(page)).toHaveText('2d20kh1+5');
    await expect(page.getByTestId('mod-adv')).toHaveAttribute('aria-pressed', 'false');
  });

  test('advantage and disadvantage cancel each other', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('mod-adv').click();
    await page.getByTestId('mod-dis').click();
    await expect(page.getByTestId('mod-adv')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('mod-dis')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('mod-dis').click();
    await expect(page.getByTestId('mod-dis')).toHaveAttribute('aria-pressed', 'false');
  });

  test('crit doubles damage dice: 1d8+2d6+3 → 2d8+4d6+3', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('mod-crit').click();
    await rollFormula(page, '1d8+2d6+3');
    await waitDone(page);
    await expect(lastHistoryFormula(page)).toHaveText('2d8+4d6+3');
  });

  test('advantage without a d20 shows an error and does not roll', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('mod-adv').click();
    await rollFormula(page, '2d6');
    await expect(page.getByTestId('error')).toContainText('Avantaj için formülde 1d20 olmalı');
    await expect(page.getByTestId('history-item')).toHaveCount(0);
    await expect(page.getByTestId('mod-adv')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('saved rolls', () => {
  test('save the current formula, roll it with one tap, survives reload', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('formula').fill('1d20+4');
    await page.getByTestId('saved-add').click();
    const editor = page.getByTestId('saved-editor');
    await expect(editor).toBeVisible();
    await expect(page.getByTestId('saved-formula')).toHaveValue('1d20+4');
    await page.getByTestId('saved-name').fill('Goblin saldırısı');
    await page.getByTestId('saved-save').click();
    await expect(editor).toBeHidden();

    await page.reload();
    await page.getByTestId('formula').fill('');
    await page.getByRole('button', { name: /Goblin saldırısı/ }).click();
    await waitDone(page);
    await expect(lastHistoryFormula(page)).toHaveText('1d20+4');
  });

  test('long-press opens the editor; rename, then delete', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('formula').fill('8d6');
    await page.getByTestId('saved-add').click();
    await page.getByTestId('saved-name').fill('Ateş topu');
    await page.getByTestId('saved-save').click();

    const chip = page.getByRole('button', { name: /Ateş topu/ });
    await chip.hover();
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await expect(page.getByTestId('saved-editor')).toBeVisible();
    await expect(page.getByTestId('history-item')).toHaveCount(0); // long-press must not roll

    await page.getByTestId('saved-name').fill('Büyük ateş topu');
    await page.getByTestId('saved-save').click();
    await expect(page.getByRole('button', { name: /Büyük ateş topu/ })).toBeVisible();

    await page.getByRole('button', { name: /Büyük ateş topu/ }).click({ button: 'right' });
    await page.getByTestId('saved-delete').click();
    await expect(page.getByRole('button', { name: /ateş topu/i })).toHaveCount(0);
  });

  test('empty name is rejected with a message', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('formula').fill('1d6');
    await page.getByTestId('saved-add').click();
    await page.getByTestId('saved-save').click();
    await expect(page.getByTestId('saved-error')).toHaveText('Bir ad yaz');
    await expect(page.getByTestId('saved-editor')).toBeVisible();
  });
});

test.describe('sound and vibration', () => {
  test('switches persist across reload', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('settings').click();
    const sound = page.getByTestId('setting-sound');
    const vibration = page.getByTestId('setting-vibration');
    await expect(sound).toHaveAttribute('aria-checked', 'true');
    await sound.click();
    await vibration.click();
    await expect(sound).toHaveAttribute('aria-checked', 'false');
    await page.reload();
    await page.getByTestId('settings').click();
    await expect(page.getByTestId('setting-sound')).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByTestId('setting-vibration')).toHaveAttribute('aria-checked', 'false');
  });

  test('rolling with sound on raises no page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await rollFormula(page, '6d6');
    await waitDone(page);
    await rollFormula(page, '1d20');
    await rollFormula(page, '3d8'); // interrupts the previous roll
    await waitDone(page);
    expect(errors).toEqual([]);
  });
});
