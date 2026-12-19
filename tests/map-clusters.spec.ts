import { expect, test } from '@playwright/test';
import travel from '../content/travel.json';
import { pressTab } from './keyboard';

test.use({ reducedMotion: 'reduce' });
for (const [width, height] of [
  [320, 480],
  [390, 844],
  [844, 390],
  [1440, 900],
]) {
  test(`passive pins and the cat stay clear of the journal at ${width} × ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/whereabouts');
    const map = page.locator('[data-travel-map]');
    const cat = page.locator('[data-keeper]');
    await expect(cat).toBeVisible();
    const resting = await cat.boundingBox();
    if (width < height) {
      const control = await page.locator('footer button').boundingBox();
      const link = await page.locator('header a').boundingBox();
      const top = await page.locator('[data-journal-top]').boundingBox();
      if (!control || !link || !top) throw new Error('Missing phone layout');
      expect(control.x).toBeGreaterThan(link.x + link.width);
      expect(control.y).toBeGreaterThanOrEqual(0);
      expect(control.y + control.height).toBeLessThanOrEqual(64);
      expect(control.height).toBeGreaterThanOrEqual(44);
      expect(top.height).toBeLessThan(height / 2);
    }
    await expect(map.locator('button, a, [tabindex]')).toHaveCount(0);
    await expect(page.locator('[popover]')).toHaveCount(0);
    const marker = map.locator('[data-selected-pin]');
    const start = await marker.boundingBox();
    if (!start) throw new Error('Missing marker');
    await page.mouse.click(
      start.x + start.width / 2,
      start.y + start.height / 2
    );
    await expect(page.getByRole('status')).toContainText('Currently in');
    const overlappingItems = () =>
      map.evaluate((el) => {
        const map = el.getBoundingClientRect();
        const header = document
          .querySelector('header a')
          ?.getBoundingClientRect();
        const history = document
          .querySelector('[data-journal-top]')
          ?.getBoundingClientRect();
        const keeper = document
          .querySelector('footer button')
          ?.getBoundingClientRect();
        if (!header || !history) throw new Error('Missing reading surfaces');
        return Array.from(el.querySelectorAll<HTMLElement>('[data-place]'))
          .filter((item) => {
            if (Number(getComputedStyle(item).opacity) === 0) return false;
            const r = item.getBoundingClientRect();
            return (
              (r.top < header.bottom && r.left < header.right) ||
              r.bottom > map.bottom + 1 ||
              r.left < 0 ||
              r.right > innerWidth ||
              (r.left < history.right && r.bottom > history.bottom + 1) ||
              (keeper &&
                r.left < keeper.right &&
                r.right > keeper.left &&
                r.top < keeper.bottom &&
                r.bottom > keeper.top)
            );
          })
          .map((el) => el.dataset.place);
      });

    for (const visit of travel.visits) {
      const button = page.locator(`[data-visit="${visit.id}"] button`);
      await button.evaluate((el: HTMLButtonElement) => el.click());
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(marker).toHaveAttribute('data-place', visit.id);
      expect(await cat.boundingBox()).toEqual(resting);
      await expect
        .poll(overlappingItems, {
          message: visit.id,
          intervals: [16, 32, 64],
          timeout: 1000,
        })
        .toEqual([]);
    }
  });
}
test('return visits retain both dates without remounting the companion', async ({
  page,
}) => {
  await page.goto('/whereabouts');
  const pet = page.locator('[data-keeper]');
  await expect(pet).toBeVisible();
  await page.locator('[data-visit="milan-2026-11"] button').click();
  await expect(page.getByRole('status')).toContainText('November 2026');
  const caption = page.locator('[data-map-caption]');
  await expect(caption).toHaveText('November 2026');
  const first = await pet.elementHandle();
  const marker = page.locator('[data-selected-pin]');
  const before = await marker.boundingBox();
  // Native activation avoids Playwright scrolling through the intervening
  // visits before the click. That would legitimately move the camera away.
  await page
    .locator('[data-visit="milan-2017-06"] button')
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByRole('status')).toContainText('June 2017');
  // The earlier trip spans three countries, all in one month.
  await expect(
    page.locator('[data-trip]:has([data-stop="milan-2017-06"]) time').first()
  ).toHaveText('June 2017');
  await expect(caption).toHaveText('Italy · June 2017');
  expect(await marker.boundingBox()).toEqual(before);
  expect(await first?.evaluate((el) => el.isConnected)).toBe(true);
  await expect(
    page.locator('[data-visit="milan-2017-06"] button')
  ).toHaveAttribute('aria-pressed', 'true');
});
test('the keyboard reaches the oldest visit and returns home without leaving the list', async ({
  page,
}) => {
  await page.goto('/whereabouts');
  const list = page.getByRole('main', { name: 'Travel journal' });
  const home = list.locator('[data-stop="singapore"]');
  await home.press('End');
  await expect(list.locator('[data-stop="stockholm-2016-08"]')).toBeFocused();
  await expect(page.getByRole('status')).toContainText('Stockholm');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('status')).toContainText('Gothenburg');
  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('status')).toContainText('Tallinn');
  await page.keyboard.press('Home');
  await expect(home).toBeFocused();
  await expect(page.getByRole('status')).toContainText('Currently in');
  await page.keyboard.press('ArrowDown');
  await expect(list.locator('[data-stop="lazise-2026-10"]')).toBeFocused();
  const back = page.getByRole('button', {
    name: 'Back to Singapore',
    exact: true,
  });
  await back.press('Enter');
  await expect(page.getByRole('status')).toContainText('Currently in');
  await expect(home).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await back.click();
  await expect(home).toBeFocused();
  await expect(page.getByRole('status')).toContainText('Currently in');
});

for (const [key, destination] of [
  ['ArrowRight', 'guangzhou-2026-08'],
  ['ArrowLeft', 'milan-2026-11'],
] as const) {
  test(`${key} steps from the focused China heading while Singapore is selected`, async ({
    page,
  }) => {
    await page.goto('/whereabouts');
    const guangzhou = page.locator('button[data-stop="guangzhou-2026-08"]');
    const china = page.locator('[data-trip]').filter({ has: guangzhou });
    await guangzhou.focus();
    await pressTab(page, 'backward');
    await expect(china.locator('h2 button')).toBeFocused();
    await expect(page.getByRole('status')).toContainText('Currently in');

    await page.keyboard.press(key);
    const stop = page.locator(`[data-stop="${destination}"]`);
    await expect(stop).toBeFocused();
    await expect(stop).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-selected-pin]')).toHaveAttribute(
      'data-place',
      destination
    );
  });
}

test('arrows step from the visible focused stop after Tab and Shift+Tab', async ({
  page,
}) => {
  await page.goto('/whereabouts');
  const rows = page.locator('[data-visit] button');
  const first = rows.nth(0);
  const second = rows.nth(1);
  const third = rows.nth(2);
  await first.focus();
  await pressTab(page);
  await expect(second).toBeFocused();
  await expect(page.getByRole('status')).toContainText('Currently in');
  await page.keyboard.press('ArrowRight');
  await expect(third).toBeFocused();
  await expect(third).toHaveAttribute('aria-pressed', 'true');
  await pressTab(page, 'backward');
  await expect(second).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
});

test('hover previews a nearby stop without moving the ring or changing the date', async ({
  page,
}) => {
  await page.goto('/whereabouts');
  await page.locator('[data-stop="lazise-2026-10"]').click();
  const pin = page.locator('[data-selected-pin]');
  const before = await pin.boundingBox();
  await page.locator('[data-stop="milan-2026-11"]').hover();
  await expect(page.locator('[data-preview]')).toHaveCount(1);
  await expect(pin).toHaveAttribute('data-place', 'lazise-2026-10');
  await expect(page.locator('[data-map-caption]')).toHaveText('October 2026');
  expect(await pin.boundingBox()).toEqual(before);
  await page.mouse.move(0, 0);
  await expect(page.locator('[data-preview]')).toHaveCount(0);
});
