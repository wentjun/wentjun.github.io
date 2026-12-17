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
  test(`passive pins and the cat stay between the header and title at ${width} × ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/whereabouts');
    const map = page.getByRole('figure', { name: 'Map of places' });
    await expect(map.locator('[data-travelling-cat]')).toBeVisible();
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
        const header = document
          .querySelector('header')
          ?.getBoundingClientRect();
        const detail = document
          .querySelector('[role=status]')
          ?.getBoundingClientRect();
        const history = document
          .querySelector('[aria-label="Travel history"]')
          ?.getBoundingClientRect();
        if (!header || !detail || !history)
          throw new Error('Missing reading surfaces');
        return Array.from(
          el.querySelectorAll<HTMLElement>(
            '[data-place-id], [data-travelling-cat]'
          )
        )
          .filter((item) => {
            if (getComputedStyle(item).visibility === 'hidden') return false;
            const r = item.getBoundingClientRect();
            return (
              r.top < header.bottom - 1 ||
              r.bottom > detail.top + 1 ||
              r.left < 0 ||
              r.right > innerWidth ||
              (r.left < history.right && r.bottom > history.top)
            );
          })
          .map((el) => el.dataset.placeId ?? 'cat');
      });

    for (const visit of travel.visits) {
      const button = page.locator(`[data-visit="${visit.id}"] button`);
      await button.evaluate((el: HTMLButtonElement) => el.click());
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('status')).toContainText(visit.city);
      // A wrapped title changes the map bounds on the next ResizeObserver
      // delivery. Recheck the actual geometry while that update settles.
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
  const pet = page.locator('[data-travelling-cat]');
  await expect(pet).toBeVisible();
  await page.locator('[data-visit="auckland-2024-11"] button').click();
  await expect(page.getByRole('status')).toContainText('November 2024');
  const first = await pet.elementHandle();
  const marker = page.locator('[data-selected-pin]');
  const before = await marker.boundingBox();
  // Native activation avoids Playwright scrolling through the intervening
  // visits before the click. That would legitimately move the camera away.
  await page
    .locator('[data-visit="auckland-2024-10"] button')
    .evaluate((button: HTMLButtonElement) => button.click());
  await expect(page.getByRole('status')).toContainText('October 2024');
  expect(await marker.boundingBox()).toEqual(before);
  expect(await first?.evaluate((el) => el.isConnected)).toBe(true);
  await expect(
    page.locator('[data-visit="auckland-2024-10"] button')
  ).toHaveAttribute('aria-pressed', 'true');
});
test('the keyboard reaches the oldest visit and returns home without leaving the list', async ({
  page,
}) => {
  await page.goto('/whereabouts');
  const list = page.getByRole('region', { name: 'Scrollable travel history' });
  await expect(page.locator('[data-travelling-cat]')).toBeVisible();
  await list.getByRole('button').first().press('Enter');
  await page.keyboard.press('End');
  await expect(list.getByRole('button').last()).toBeFocused();
  await expect(page.getByRole('status')).toContainText('Stockholm');
  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('status')).toContainText('Gothenburg');
  await page.keyboard.press('Home');
  await expect(list).toBeFocused();
  await expect(page.getByRole('status')).toContainText('Currently in');
  await page.keyboard.press('ArrowDown');
  await expect(list.getByRole('button').first()).toBeFocused();
  const back = page.getByRole('button', {
    name: 'Back to Singapore',
    exact: true,
  });
  await expect(back).toHaveText('Singapore');
  await back.press('Enter');
  await expect(page.getByRole('status')).toContainText('Currently in');
  await expect(back).toHaveCount(0);
  await expect(list).toBeFocused();
  await expect(
    page.getByRole('region', { name: 'Travel history', exact: true })
  ).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('ArrowDown');
  await expect(list.getByRole('button').first()).toBeFocused();
  await back.click();
  await expect(list).toBeFocused();
  await expect(page.getByRole('status')).toContainText('Currently in');
});

test('arrows step from the focused visit after Tab and Shift+Tab', async ({
  page,
}) => {
  await page.goto('/whereabouts');
  await expect(page.locator('[data-travelling-cat]')).toBeVisible();
  const list = page.getByRole('region', { name: 'Scrollable travel history' });
  const rows = list.getByRole('button');
  const first = rows.nth(0);
  const second = rows.nth(1);
  const third = rows.nth(2);
  await first.focus();
  await pressTab(page);
  await expect(second).toBeFocused();
  await expect(page.getByRole('status')).toContainText('Currently in');
  await page.keyboard.press('ArrowDown');
  await expect(third).toBeFocused();
  await expect(third).toHaveAttribute('aria-pressed', 'true');
  await pressTab(page, 'backward');
  await expect(second).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
});
