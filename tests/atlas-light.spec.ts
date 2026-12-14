import { expect, test } from '@playwright/test';

const at = (hour: string) => new Date(`2026-12-14T${hour}:00+08:00`);

test('selecting a visit changes the map but keeps the Singapore wall', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(at('18:30'));
  await page.goto('/whereabouts');
  const atlas = page.locator('[data-atlas]');
  await expect(atlas).toHaveAttribute('data-rendered', '');
  const canvas = atlas.locator('canvas');
  const before = await canvas.evaluate((wall: HTMLCanvasElement) =>
    wall.toDataURL()
  );
  await page.locator('[data-visit="seogwipo-2026-05"] button').click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Seogwipo'
  );
  await expect(atlas).toHaveCSS('color-scheme', 'light');
  expect(
    await canvas.evaluate(
      (wall: HTMLCanvasElement, original) => wall.toDataURL() === original,
      before
    )
  ).toBe(true);
});

test('the atlas follows the room through golden hour, night and sunrise without a worker', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'OffscreenCanvas', { value: undefined });
  });
  await page.clock.install({ time: at('18:30') });
  await page.goto('/whereabouts');
  const atlas = page.locator('[data-atlas]');
  const still = () =>
    atlas.evaluate((el) => getComputedStyle(el, '::before').backgroundImage);
  await expect(page.locator('[data-pin-count]').first()).toBeAttached();
  await expect.poll(still).toContain('/1110.webp');
  await expect(atlas).toHaveCSS('color-scheme', 'light');
  await page.clock.fastForward(40 * 60000);
  await expect.poll(still).toContain('/1150.webp');
  await expect(atlas).toHaveCSS('color-scheme', 'dark');
  await page.clock.fastForward(12 * 3600000 + 5 * 60000);
  await expect.poll(still).toContain('/435.webp');
  await expect(atlas).toHaveCSS('color-scheme', 'light');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Singapore');
});

test('a daytime override follows the atlas wordmark and expires after a missed day', async ({
  page,
}) => {
  await page.clock.install({ time: at('01:00') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toHaveAttribute('aria-pressed', 'true');
  await cat.click();
  await page.getByRole('link', { name: 'Whereabouts' }).click();
  const atlas = page.locator('[data-atlas]');
  await expect(atlas).toHaveAttribute('data-rendered', '');
  await expect(atlas).toHaveCSS('color-scheme', 'light');
  await page.getByRole('link', { name: /Wen Tjun/ }).click();
  await expect(cat).toBeEnabled();
  await expect(cat).toHaveAttribute('aria-pressed', 'false');
  await page.goBack();
  await expect(atlas).toHaveCSS('color-scheme', 'light');
  await page.clock.fastForward(24 * 3600000);
  await expect(atlas).toHaveCSS('color-scheme', 'dark');
});

test('a direct visit has night lighting before hydration and keeps the pin clear of the date', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(at('00:00'));
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/_next/static/**/*.js*', async (route) => {
    await gate;
    await route.continue();
  });
  const atlas = page.locator('[data-atlas]');
  try {
    await page.goto('/whereabouts', { waitUntil: 'commit' });
    await expect(atlas).toHaveAttribute('data-dark', '');
    expect(
      await atlas.evaluate(
        (el) => getComputedStyle(el, '::before').backgroundImage
      )
    ).toContain('/room/stills/0.webp');
    await expect(
      page.locator('meta[name="theme-color"]').first()
    ).toHaveAttribute('content', '#121e2e');
  } finally {
    release();
  }
  await expect(atlas).toHaveAttribute('data-rendered', '');
  await page.locator('[data-visit="seogwipo-2026-05"] button').click();
  await expect(page.getByRole('status')).toContainText('May 2026');
  const pin = await page.locator('[data-selected-pin]').boundingBox();
  const detail = await page.getByRole('status').boundingBox();
  if (!pin || !detail) throw new Error('Missing map pin or date');
  expect(pin.y + pin.height).toBeLessThanOrEqual(detail.y);
});
