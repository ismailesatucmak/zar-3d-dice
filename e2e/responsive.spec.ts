import { expect, test } from '@playwright/test';

test('a 20d20 roll never freezes the screen', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  // Measure the longest gap between animation frames while the roll is built and played.
  await page.evaluate(() => {
    const w = window as unknown as { maxGap: number; stopGaps: boolean };
    w.maxGap = 0;
    w.stopGaps = false;
    let last = performance.now();
    const loop = (t: number) => {
      w.maxGap = Math.max(w.maxGap, t - last);
      last = t;
      if (!w.stopGaps) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });

  await page.getByTestId('formula').fill('20d20');
  await page.getByTestId('roll').click();
  await expect(page.getByTestId('result')).toHaveAttribute('data-state', 'done', { timeout: 60_000 });
  const maxGap = await page.evaluate(() => {
    const w = window as unknown as { maxGap: number; stopGaps: boolean };
    w.stopGaps = true;
    return w.maxGap;
  });
  console.log(`longest frame gap: ${Math.round(maxGap)} ms`);
  // Headless Chromium renders WebGL in software: under 4× throttling ordinary frames already take
  // 120–150 ms and the first frame of a throw up to ~550 ms. Physics on the main thread froze it for
  // 6.5 s; under 2 s (with headroom for parallel test load) means the screen keeps moving.
  expect(maxGap).toBeLessThan(2000);
});
