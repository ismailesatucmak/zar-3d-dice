import { expect, test } from '@playwright/test';
declare const process: { env: Record<string, string | undefined> }; // Node global; tsconfig has no node types

const FORMULAS = ['1d20', '2d20kh1+5', '4d6dl1', '8d6', '20d6', '1d100', '1d6!', '10d20', '20d20'];

test('phone checklist timings', async ({ page }) => {
  test.setTimeout(120_000); // nine throttled rolls in a row
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // ZAR_LOOK=kristal/ahsap measures with a heavier dice theme and textured surface.
  const look = process.env.ZAR_LOOK?.split('/');
  if (look) {
    const saved = JSON.stringify({ diceTheme: look[0], surface: look[1] });
    await page.addInitScript((s) => localStorage.setItem('zar.settings.v1', s), saved);
  }
  await page.goto('/');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); // mid-range phone
  for (const f of FORMULAS) {
    await page.getByTestId('formula').fill(f);
    const t0 = Date.now();
    await page.getByTestId('roll').click();
    await expect(page.getByTestId('result')).toHaveAttribute('data-state', 'done', { timeout: 30_000 });
    const ms = Date.now() - t0;
    const total = await page.getByTestId('total').textContent();
    console.log(`${f.padEnd(10)} ${String(ms).padStart(5)} ms  total=${total}`);
    await page.screenshot({ path: `test-results/check-${f.replace(/[^a-z0-9]/gi, '_')}.png` });
  }
  expect(errors).toEqual([]);
});
