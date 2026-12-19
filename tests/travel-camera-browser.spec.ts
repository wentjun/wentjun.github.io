import { expect, type Page, test } from '@playwright/test';
import type { Chunk } from '../src/components/whereabouts/geography';
import { visits } from '../src/components/whereabouts/places';

async function select(page: Page, id: string) {
  await page
    .locator(`[data-stop="${id}"]`)
    .evaluate((el: HTMLButtonElement) => el.click());
  await expect(page.locator('[data-selected-pin]')).toHaveAttribute(
    'data-place',
    id
  );
}

for (const width of [390, 1440]) {
  test(`blocked detailed coastlines retain aligned fallback through interrupted flights at ${width}px`, async ({
    page,
  }) => {
    await page.route('**/whereabouts/geometry.json', (route) => route.abort());
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/whereabouts');
    const map = page.locator('[data-travel-map]');
    const moving = map.locator('[data-moving]');
    for (const id of ['paris-2017-07', 'seogwipo-2026-05']) {
      await select(page, id);
      await expect(moving).toHaveAttribute('data-moving', 'true');
      const visit = visits.find((v) => v.id === id);
      if (!visit) throw new Error('Missing visit');
      const fallback = map.locator('[data-fallback]').last();
      await expect(fallback).toBeVisible();
      await expect(fallback.locator('path')).toHaveAttribute(
        'data-country',
        visit.country
      );
      const error = await map
        .locator('[data-selected-pin]')
        .evaluate(async (pin, visit) => {
          const image = pin.parentElement?.querySelector('image');
          if (!image) throw new Error('Missing fallback');
          const samples = [];
          for (let i = 0; i < 5; i++) {
            await new Promise(requestAnimationFrame);
            const land = image.getBoundingClientRect(),
              p = pin.getBoundingClientRect();
            samples.push(
              Math.hypot(
                land.x +
                  (land.width * (visit.longitude + 180)) / 360 -
                  p.x -
                  p.width / 2,
                land.y +
                  (land.height * (90 - visit.latitude)) / 180 -
                  p.y -
                  p.height / 2
              )
            );
          }
          return Math.max(...samples);
        }, visit);
      expect(error).toBeLessThan(1);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(moving).toHaveAttribute('data-moving', 'false');
    await expect
      .poll(() =>
        map.evaluate((el) => el.getAnimations({ subtree: true }).length)
      )
      .toBe(0);
    const ring = map.locator('[data-selected-pin]');
    const bounds = await ring.boundingBox();
    await page.waitForTimeout(800);
    expect(await ring.boundingBox()).toEqual(bounds);
    await expect(ring).toHaveAttribute('data-place', 'seogwipo-2026-05');
  });
}

test('paints detailed land and settles immediately on resize during a flight', async ({
  page,
}) => {
  await page.goto('/whereabouts');
  const chart = page.locator('canvas[data-country]').last();
  await expect(chart).toBeVisible();
  expect(
    await chart.evaluate((el: HTMLCanvasElement) =>
      el
        .getContext('2d')
        ?.getImageData(0, 0, el.width, el.height)
        .data.some((v) => v > 0)
    )
  ).toBe(true);
  await select(page, 'paris-2017-07');
  await expect(page.locator('[data-moving]')).toHaveAttribute(
    'data-moving',
    'true'
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('[data-moving]')).toHaveAttribute(
    'data-moving',
    'false'
  );
  await expect(chart).toHaveAttribute('data-country', 'France');
  await expect(page.locator('[data-selected-pin]')).toHaveAttribute(
    'data-place',
    'paris-2017-07'
  );
});

for (const damage of ['missing destination', 'corrupt visible polygon']) {
  test(`detailed geometry with a ${damage} retains the 50m coastline through selection`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/whereabouts/geometry.json', async (route) => {
      const chunks: Chunk[] = await (await route.fetch()).json();
      const json =
        damage === 'missing destination'
          ? chunks.filter(([name]) => name !== 'France')
          : chunks.map((chunk) =>
              chunk[0] === 'Singapore'
                ? [...chunk.slice(0, 5), 'invalid!']
                : chunk
            );
      await route.fulfill({ json });
    });
    const response = page.waitForResponse('**/whereabouts/geometry.json');
    await page.goto('/whereabouts');
    await (await response).finished();
    await expect(page.locator('[data-moving]')).toBeAttached();
    await expect(page.locator('[data-fallback]')).toBeVisible();
    await select(page, 'paris-2017-07');
    await expect(page.locator('[data-fallback] path').last()).toHaveAttribute(
      'data-country',
      'France'
    );
    expect(errors).toEqual([]);
  });
}
