import { expect, type Page, test } from '@playwright/test';
import travel from '../content/travel.json';

const cat = (page: Page) => page.locator('[data-travelling-cat]');
const visit = (page: Page, id: string) =>
  page.locator(`[data-visit="${id}"] button`);

test('history hover tracks the cursor without moving the map or selecting a city', async ({
  page,
}) => {
  await page.goto('/whereabouts');
  await expect(cat(page)).toBeVisible();
  const map = page.getByRole('figure', { name: 'Map of places' });
  await expect(map.locator('button, [tabindex]')).toHaveCount(0);
  await expect(page.locator('[popover]')).toHaveCount(0);
  // Hovering an offscreen visit scrolls the history, which selects a city.
  // Use the two newest entries so this stays a pure hover as trips are added.
  const [first, second] = [...travel.visits].sort((a, b) =>
    b.month.localeCompare(a.month)
  );
  const row = visit(page, first.id);
  const other = visit(page, second.id);
  await expect(row).toBeInViewport({ ratio: 1 });
  await expect(other).toBeInViewport({ ratio: 1 });
  const start = await map.locator('image').boundingBox();
  await row.hover();
  await expect(row.getByText(first.city, { exact: true })).toHaveCSS(
    'text-decoration-line',
    'underline'
  );
  await expect(page.locator('[data-visit] [aria-pressed=true]')).toHaveCount(0);
  await expect
    .poll(() =>
      cat(page).evaluate((el) =>
        parseFloat(getComputedStyle(el).getPropertyValue('--look-x'))
      )
    )
    .toBeLessThan(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Singapore');
  expect(await map.locator('image').boundingBox()).toEqual(start);
  await row.click();
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  await other.hover();
  expect(
    await row.evaluate((el) => getComputedStyle(el, '::before').width)
  ).toBe('6px');
  expect(
    await other.evaluate((el) => getComputedStyle(el, '::before').content)
  ).toBe('none');
  await expect(cat(page)).toBeVisible();
  await expect(page.getByRole('status')).toContainText(first.city);
});

test('the cat plays, naps and wakes without changing the location', async ({
  page,
}) => {
  const day = new Date('2026-12-14T00:00:00+08:00');
  await page.clock.install({ time: day });
  await page.clock.pauseAt(new Date(+day + 1000));
  await page.goto('/whereabouts');
  const pet = cat(page);
  await expect(pet).toBeAttached();
  await page.clock.runFor(1100);
  await expect(pet).toHaveAttribute('data-play', 'arrival');
  await page.clock.runFor(6900);
  let played = false;
  for (let step = 0; step < 16; step++) {
    await page.clock.runFor(500);
    if ((await pet.getAttribute('data-play')) === 'hunt') {
      played = true;
      break;
    }
  }
  expect(played).toBe(true);
  await page.clock.runFor(14500);
  await expect(pet).toHaveAttribute('data-asleep', '');
  const tail = pet.locator('[data-map-tail]');
  const d = await tail.getAttribute('d');
  await page.clock.runFor(1200);
  expect(await tail.getAttribute('d')).not.toBe(d);
  await page.mouse.move(50, 110);
  await page.clock.runFor(1000);
  await expect(pet).not.toHaveAttribute('data-asleep', '');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Singapore');
});

test('a horizontal stroke pets the cat while a vertical swipe travels', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/whereabouts');
  const pet = cat(page);
  await expect(pet).toBeVisible();
  const head = await pet.locator('[data-head]').boundingBox();
  if (!head) throw new Error('Missing cat head');
  const x = head.x + head.width / 2,
    y = head.y + head.height / 2;
  const gesture = async (...moves: [number, number][]) => {
    await page.locator('[data-travel-map]').evaluate(
      async (el, { x, y, moves }) => {
        function send(name: string, offsetX: number, offsetY: number) {
          const e = new Event(name, { bubbles: true, cancelable: true });
          Object.defineProperty(e, 'touches', {
            value:
              name === 'touchend'
                ? []
                : [{ clientX: x + offsetX, clientY: y + offsetY }],
          });
          el.dispatchEvent(e);
        }
        send('touchstart', -8, 0);
        await new Promise((r) => setTimeout(r, 110));
        for (const [dx, dy] of moves) send('touchmove', dx - 8, dy);
        send('touchend', 0, 0);
      },
      { x, y, moves }
    );
  };
  // A short vertical wobble in the middle of a stroke is still one pet.
  await gesture([1, -3], [14, 0], [20, -1], [21, -5], [30, -5]);
  const list = page.getByRole('region', { name: 'Scrollable travel history' });
  expect(await list.evaluate((el) => el.scrollTop)).toBe(0);
  await expect(pet).toHaveAttribute('data-pet', '');
  await expect(page.getByRole('status')).toContainText('Currently in');
  await gesture([2, -3], [0, -175]);
  await expect(page.getByRole('status')).toContainText('Was in');
  await expect(pet).toBeVisible();
  await expect(pet).not.toHaveAttribute('data-pet', '');
});

test('rotating the screen preserves the visit and reduced motion keeps the cat still', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/whereabouts');
  await expect(cat(page)).toBeVisible();
  const row = visit(page, 'hualien-2023-04');
  await row.click();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(row).toBeInViewport();
  await expect(row).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('status')).toContainText('Hualien');
  await expect(cat(page)).toHaveCSS('animation-name', 'none');
  await expect(cat(page)).not.toHaveAttribute('data-play', /.+/);
  await expect(page.locator('[data-selected-pin]')).toHaveAttribute(
    'data-place-id',
    'hualien-2023-04'
  );
});
