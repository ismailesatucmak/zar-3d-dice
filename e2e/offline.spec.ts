import { expect, test, type Page } from '@playwright/test';

async function serviceWorkerReady(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    // Wait until this page is actually controlled, so a reload is served from the cache.
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }),
      );
    }
    return reg.active?.state;
  });
}

test('installs a service worker', async ({ page }) => {
  await page.goto('/');
  await serviceWorkerReady(page);
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
});

test('works offline after the first visit, textures included', async ({ page, context }) => {
  await page.goto('/');
  await serviceWorkerReady(page);

  await context.setOffline(true);
  const failed: string[] = [];
  page.on('requestfailed', (r) => failed.push(r.url()));
  await page.reload();

  await page.getByTestId('formula').fill('3d6');
  await page.getByTestId('roll').click();
  await expect(page.getByTestId('result')).toHaveAttribute('data-state', 'done', { timeout: 15_000 });

  const texture = page.waitForResponse((r) => r.url().includes('ahsap-color.jpg'));
  await page.getByTestId('settings').click();
  await page.getByTestId('surface-ahsap').click();
  expect((await texture).ok()).toBe(true);
  expect(failed).toEqual([]);
});

test('serves a valid manifest', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = await (await request.get(href!)).json();
  expect(manifest.short_name).toBe('Zar');
  expect(manifest.lang).toBe('tr');
  expect(manifest.display).toBe('standalone');
  const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
});
