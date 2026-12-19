import { expect, type Page, test } from '@playwright/test';

const at = (hour: string) => new Date(`2026-12-14T${hour}:00+08:00`);

async function edgeColor(page: Page) {
  const theme = page.locator('meta[name="theme-color"]').first();
  const color = await theme.getAttribute('content');
  if (!color) throw new Error('Missing browser color');
  const rgb = color
    .slice(1)
    .match(/../g)
    ?.map((hex) => parseInt(hex, 16));
  for (const layer of ['html', 'body']) {
    await expect(page.locator(layer)).toHaveCSS(
      'background-color',
      `rgb(${rgb?.join(', ')})`
    );
  }
  return color;
}

test('the page edges follow Singapore light, route changes and the cat', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(at('18:30'));
  await page.goto('/');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(page.locator('main')).toHaveAttribute('data-rendered', '');
  const gold = await edgeColor(page);
  expect(gold).not.toBe('#cedbd8');
  await page.getByRole('link', { name: 'Whereabouts' }).click();
  await expect(page.locator('[data-atlas]')).toHaveAttribute(
    'data-rendered',
    ''
  );
  expect(await edgeColor(page)).toBe(gold);
  await page.getByRole('link', { name: /Wen Tjun/ }).click();
  await expect(cat).toBeEnabled();
  await cat.click();
  await expect(page.locator('main')).toHaveAttribute('data-dark', '');
  expect(await edgeColor(page)).toBe('#121e2e');
  await page.getByRole('link', { name: 'Whereabouts' }).click();
  await expect(page.locator('[data-atlas]')).toHaveAttribute(
    'data-rendered',
    ''
  );
  expect(await edgeColor(page)).toBe('#121e2e');
  await page.reload();
  await expect(page.locator('[data-atlas]')).toHaveAttribute(
    'data-rendered',
    ''
  );
  expect(await edgeColor(page)).toBe('#121e2e');
});

test('selecting a visit changes the map but keeps the Singapore wall', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(at('18:30'));
  await page.goto('/whereabouts');
  const atlas = page.locator('[data-atlas]');
  await expect(atlas).toHaveAttribute('data-rendered', '');
  const canvas = atlas.locator(':scope > canvas');
  const before = await canvas.evaluate((wall: HTMLCanvasElement) =>
    wall.toDataURL()
  );
  await page.locator('[data-visit="seogwipo-2026-05"] button').click();
  await expect(page.getByRole('status')).toContainText('Seogwipo');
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
  await expect(page.locator('[data-selected-pin]').first()).toBeAttached();
  await expect.poll(still).toContain('/1110.webp');
  await expect(atlas).toHaveCSS('color-scheme', 'light');
  const wash = () =>
    page
      .locator('[data-travel-map]')
      .evaluate((el) => Number(getComputedStyle(el, '::before').opacity));
  expect(await wash()).toBeCloseTo(0.675, 3);
  const gold = await edgeColor(page);
  await page.clock.fastForward(40 * 60000);
  await expect.poll(still).toContain('/1150.webp');
  await expect(atlas).toHaveCSS('color-scheme', 'dark');
  expect(await wash()).toBeCloseTo(0.535, 3);
  const dusk = await edgeColor(page);
  expect(dusk).not.toBe('#121e2e');
  await page.clock.fastForward(12 * 3600000 + 5 * 60000);
  await expect.poll(still).toContain('/435.webp');
  await expect(atlas).toHaveCSS('color-scheme', 'light');
  expect(new Set([gold, dusk, await edgeColor(page)]).size).toBe(3);
  await expect(page.getByRole('status')).toContainText('Singapore');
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
    expect(await edgeColor(page)).toBe('#121e2e');
    const visit = page.locator('[data-visit="seogwipo-2026-05"]');
    await expect(visit).toContainText('Seogwipo');
    await expect(page.locator('[data-fallback]')).toBeVisible();
    await expect(page.locator('[data-selected-pin]')).toHaveCSS(
      'width',
      '11px'
    );
    await expect(visit.getByRole('button')).toHaveCount(0);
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
  const detail = await page
    .locator('[data-visit="seogwipo-2026-05"]')
    .boundingBox();
  if (!pin || !detail) throw new Error('Missing map pin or date');
  expect(pin.y + pin.height).toBeLessThanOrEqual(detail.y);
});

test('twilight deepens the journal and return accent without recoloring the pin', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(at('19:02'));
  await page.goto('/whereabouts');
  const city = page.locator('[data-stop="venice-2026-11"]');
  await city.click();
  const accent = await page
    .locator('[aria-pressed=true], footer button')
    .evaluateAll((elements) =>
      elements.map((el) => {
        const ctx = document.createElement('canvas').getContext('2d');
        if (!ctx) throw new Error('Missing color sampler');
        ctx.fillStyle = getComputedStyle(el).color;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data];
      })
    );
  expect(accent).toEqual([
    [89, 19, 6, 255],
    [89, 19, 6, 255],
  ]);
  await expect(page.locator('[data-selected-pin]')).toHaveCSS(
    'background-color',
    'rgb(136, 34, 15)'
  );
});
