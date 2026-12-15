import { expect, type Page, test } from '@playwright/test';
import travel from '../content/travel.json';
import { pressTab } from './keyboard';

const history = [...travel.visits].sort((a, b) =>
  b.month.localeCompare(a.month)
);
const current = travel.currentLocation;
const countries = [
  ...new Set([current.country, ...history.map((v) => v.country)]),
];
const pinCount = new Set(
  [current, ...history].map((v) => `${v.city}/${v.country}`)
).size;
const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
const list = (page: Page) =>
  page.getByRole('region', { name: 'Scrollable travel history', exact: true });
const row = (page: Page, id: string) => page.locator(`[data-visit="${id}"]`);
const map = (page: Page) => page.getByRole('figure', { name: 'Map of places' });

async function openPage(page: Page) {
  await page.goto('/whereabouts');
  await expect(map(page).locator('[data-place-id]')).toHaveCount(pinCount);
  await page.evaluate(() => document.fonts.ready);
}

async function scrollToVisit(page: Page, id: string) {
  await row(page, id).evaluate((element) => {
    const scroller = element.closest<HTMLElement>(
      '[aria-label="Scrollable travel history"]'
    );
    if (!scroller) throw new Error('Missing travel list');
    const bounds = element.getBoundingClientRect();
    // Position the row just below the pinned year.
    scroller.scrollTo({
      top: Math.max(
        5,
        scroller.scrollTop +
          bounds.top -
          scroller.getBoundingClientRect().top -
          32
      ),
      behavior: 'instant',
    });
  });
  await expect(row(page, id).getByRole('button')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('navigates from home and back, including browser history', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Whereabouts', exact: true }).click();
  await expect(page).toHaveURL(/\/whereabouts$/);
  await expect(page).toHaveTitle('Whereabouts - Wen Tjun');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    current.city
  );
  await page.getByRole('link', { name: 'Back to home' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wen Tjun');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  const night = (await cat.getAttribute('aria-pressed')) === 'true';
  await cat.click();
  await expect(cat).toHaveAttribute('aria-pressed', String(!night));
  await page.goBack();
  await expect(page).toHaveURL(/\/whereabouts$/);
  await expect(map(page).locator('[data-place-id]')).toHaveCount(pinCount);
});

test('renders the editable record in date order, preserving same-month order', async ({
  page,
}) => {
  await openPage(page);
  await expect(page.getByRole('status')).toContainText('Currently in');
  expect(
    await list(page)
      .locator('[data-visit]')
      .evaluateAll((rows) => rows.map((r) => r.getAttribute('data-visit')))
  ).toEqual(history.map((v) => v.id));
  expect(
    await list(page)
      .locator('time')
      .evaluateAll((times) => times.map((t) => t.getAttribute('datetime')))
  ).toEqual(history.map((v) => v.month));
  await expect(list(page).getByRole('heading', { level: 2 })).toHaveText([
    ...new Set(history.map((v) => v.month.slice(0, 4))),
  ]);
  await expect(map(page).locator('path[data-country]')).toHaveCount(
    countries.length
  );
  await expect(
    page.getByRole('button', {
      name: /Zoom to|Show world|Scroll to travel|Now in/,
    })
  ).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Places I’ve been' })
  ).toHaveCount(0);
});

test('uses month-based future and past status and refreshes it on focus', async ({
  page,
}) => {
  const visit = history[0];
  await page.clock.setFixedTime(new Date('2000-01-01T12:00:00Z'));
  await openPage(page);
  await row(page, visit.id).getByRole('button').click();
  await expect(page.getByRole('status')).toContainText(
    `Heading to · ${monthLabel(visit.month)}`
  );
  await page.clock.setFixedTime(new Date(`${visit.month}-15T12:00:00Z`));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('status')).toContainText(
    `Was in · ${monthLabel(visit.month)}`
  );
  await scrollToVisit(page, history[2].id);
  await list(page).evaluate((element) =>
    element.scrollTo({ top: 0, behavior: 'instant' })
  );
  await expect(page.getByRole('status')).toContainText('Currently in');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    current.city
  );
});

test('the history updates the country highlight and keeps dense destinations distinct', async ({
  page,
}) => {
  await openPage(page);
  for (const id of ['pingxi-2023-04', 'shifen-2023-04', 'seogwipo-2026-05']) {
    const visit = history.find((v) => v.id === id);
    if (!visit) throw new Error('Missing visit');
    const button = row(page, id).getByRole('button');
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      visit.city
    );
    await expect(map(page).locator('path[data-active="true"]')).toHaveAttribute(
      'data-country',
      visit.country
    );
  }
});

for (const width of [390, 1440]) {
  test(`height-only resize keeps the same visit at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 671 });
    await openPage(page);
    const visit = row(page, 'hualien-2023-04').getByRole('button');
    await visit.press('Enter');
    for (const height of [670, 671]) {
      await page.setViewportSize({ width, height });
      await expect(page.locator('footer')).toBeVisible({
        visible: height > 670,
      });
      await expect(visit).toBeInViewport({ ratio: 0.95 });
      await expect(visit).toBeFocused();
      await expect(visit).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('status')).toContainText('Hualien');
    }
  });

  test(`tracks the first readable visit across rows and years in both directions at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await openPage(page);
    const scroller = list(page);
    const year = page.locator('[aria-label="Travel history"] > [aria-hidden]');
    const boundary = history.findIndex(
      (visit) => visit.month.slice(0, 4) !== history[0].month.slice(0, 4)
    );
    for (const index of [1, boundary]) {
      const previous = row(page, history[index - 1].id);
      const center = await previous.evaluate((el) => {
        const list = el.closest('section[tabindex]');
        if (!list) throw new Error('Missing travel list');
        const rect = el.getBoundingClientRect();
        return (
          list.scrollTop +
          rect.top -
          list.getBoundingClientRect().top +
          rect.height / 2
        );
      });
      // Stop on either side of the top fade, including the gap before a year.
      const offsets =
        index === boundary ? [44, 35, -45, 35, 44] : [44, 35, 0, 35, 44];
      for (const offset of offsets) {
        const top = Math.round(center - offset);
        await scroller.evaluate((el, y) => {
          el.scrollTop = y;
        }, top);
        const visit = history[offset === 44 ? index - 1 : index];
        await expect(row(page, visit.id).getByRole('button')).toHaveAttribute(
          'aria-pressed',
          'true'
        );
        await expect(page.getByRole('status')).toContainText(visit.city);
        await expect(year).toHaveText(visit.month.slice(0, 4));
        expect(await scroller.evaluate((el) => el.scrollTop)).toBe(top);
      }
    }
  });

  test(`scrolls through every visit without skipping or scrolling the page at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await openPage(page);
    await expect(list(page)).toHaveAttribute('data-before', 'false');
    await expect(list(page)).toHaveAttribute('data-after', 'true');
    for (const visit of history) await scrollToVisit(page, visit.id);
    await expect(list(page)).toHaveAttribute('data-after', 'false');
    for (const visit of history.slice(-4).reverse())
      await scrollToVisit(page, visit.id);
    await expect(list(page)).toHaveAttribute('data-after', 'true');
    await list(page).evaluate((element) =>
      element.scrollTo({ top: 0, behavior: 'instant' })
    );
    await expect(page.getByRole('status')).toContainText('Currently in');
    await expect(list(page)).toHaveAttribute('data-before', 'false');
    expect(
      await page.evaluate(() => document.scrollingElement?.scrollTop)
    ).toBe(0);
    await expect(map(page)).toBeInViewport();
  });
}

test('resizing text preserves a visit reached by free scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPage(page);
  const scroller = list(page);
  await scrollToVisit(page, 'goreme-2025-05');
  const selected = row(page, 'goreme-2025-05').getByRole('button');
  const offset = () => scroller.evaluate((el) => el.scrollTop);
  const before = await offset();
  const zoom = await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await expect.poll(offset).toBeGreaterThan(before);
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  const enlarged = await offset();
  await zoom.evaluate((el) => el.parentNode?.removeChild(el));
  await expect.poll(offset).toBeLessThan(enlarged);
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
});

test('larger reading text keeps the selected visit, year and pin in view', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page);
  const visit = row(page, 'mount-maunganui-2024-10').getByRole('button');
  await visit.press('Enter');
  const title = page.getByRole('heading', { level: 1 });
  const original = await title.evaluate((el) => getComputedStyle(el).fontSize);
  for (const scale of [1.25, 1.5, 2]) {
    await page.addStyleTag({ content: `html { font-size: ${scale * 100}% }` });
    await expect(visit.getByText('Mount Maunganui')).toHaveCSS(
      'font-size',
      `${19 * scale}px`
    );
    await expect(visit.locator('time')).toHaveCSS(
      'font-size',
      `${13 * scale}px`
    );
    await expect(
      page.locator('[aria-label="Travel history"] > [aria-hidden]')
    ).toHaveCSS('font-size', `${15 * scale}px`);
    await expect(page.getByRole('status').locator('p')).toHaveCSS(
      'font-size',
      `${15 * scale}px`
    );
    await expect(title.locator('span')).toHaveCSS(
      'font-size',
      `${14 * scale}px`
    );
    await expect(title).toHaveCSS('font-size', original);
    await expect(page.locator('footer a')).toHaveCSS(
      'font-size',
      `${12 * scale}px`
    );
  }
  for (const [width, height] of [
    [390, 844],
    [320, 480],
    [320, 256],
    [568, 232],
    [844, 390],
    [820, 1180],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(visit).toBeFocused();
    await expect(visit).toHaveAttribute('aria-pressed', 'true');
    await expect(map(page).locator('[data-selected-pin]')).toBeVisible();
    if (width === 320 && height === 256) {
      // With double-sized text the atlas is now taller than the screen.
      // The full map gets the top of the page and the list follows it.
      await expect(map(page).locator('[data-travelling-cat]')).toBeVisible();
      await expect
        .poll(() =>
          page.getByRole('status').evaluate((details) => {
            const history = document.querySelector(
              '[aria-label="Travel history"]'
            );
            return (
              history &&
              details.getBoundingClientRect().bottom <=
                history.getBoundingClientRect().top
            );
          })
        )
        .toBe(true);
    }
    await expect
      .poll(() =>
        visit.evaluate((button) => {
          const list = button.closest<HTMLElement>('[data-before]');
          if (!list) throw Error('Missing history');
          const box = list.getBoundingClientRect();
          const focused = button.getBoundingClientRect();
          const year = list.previousElementSibling?.getBoundingClientRect();
          const style = getComputedStyle(list);
          return (
            year &&
            focused.top >= year.bottom &&
            focused.bottom <=
              box.bottom - parseFloat(style.scrollPaddingBottom) + 1 &&
            list.scrollWidth <= list.clientWidth
          );
        })
      )
      .toBe(true);
  }
  await page.keyboard.press('End');
  await expect(list(page).getByRole('button').last()).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.getByRole('status')).toContainText('Currently in');
});

test('compact history keeps city names whole and leaves room for keyboard focus', async ({
  page,
}) => {
  await openPage(page);
  await page.evaluate(() => document.fonts.ready);
  const visit = row(page, 'guangzhou-2026-08').getByRole('button');
  await visit.press('Enter');
  for (const [width, height] of [
    [402, 350],
    [320, 256],
    [480, 320],
    [568, 320],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(visit).toBeFocused();
    const bounds = await visit.evaluate((button) => {
      const city = button.querySelector('span span');
      const month = button.querySelector('time');
      if (!city || !month) throw new Error('Missing visit labels');
      const text = document.createRange();
      text.selectNodeContents(city);
      return {
        lines: text.getClientRects().length,
        dotInset: parseFloat(getComputedStyle(button, '::before').left),
        monthInset:
          button.getBoundingClientRect().right -
          month.getBoundingClientRect().right,
      };
    });
    expect(bounds.lines, String(width)).toBe(1);
    // Keep both marks clear of the 2px inset outline.
    expect(bounds.dotInset).toBeGreaterThan(2);
    expect(bounds.monthInset).toBeGreaterThan(2);
  }
});

test('forced colors distinguish the selected pin from the wall and other pins', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await openPage(page);
  const atlas = page.locator('[data-atlas]');
  const pin = atlas.locator('[data-selected-pin]');
  const other = atlas
    .locator('[data-place-id]:not([data-selected-pin])')
    .first();
  await expect(atlas.locator('canvas')).toBeHidden();
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: scheme });
    const background = (el: HTMLElement) =>
      getComputedStyle(el).backgroundColor;
    const paper = await atlas.evaluate(background);
    const ink = await other.evaluate(background);
    expect(ink).not.toBe(paper);
    expect(await pin.evaluate(background)).not.toBe(paper);
    expect(await pin.evaluate(background)).not.toBe(ink);
  }
});

test('landscape geography stays out from behind twilight month labels', async ({
  page,
}) => {
  await page.setViewportSize({ width: 480, height: 320 });
  await page.clock.setFixedTime(new Date('2026-12-14T19:03:00+08:00'));
  await openPage(page);
  // Compare both crops against the same wall, after the initial still swaps out.
  await expect(page.locator('[data-atlas]')).toHaveAttribute(
    'data-rendered',
    ''
  );
  await row(page, 'guangzhou-2026-08').getByRole('button').press('Enter');
  await expect(map(page).locator('[data-travelling-cat]')).toBeVisible();
  const month = row(page, 'aewol-2026-05').locator('time');
  await expect(month).toBeInViewport({ ratio: 1 });
  // The wall should be the only background under this date, even over land.
  const visible = await month.screenshot();
  const withoutMap = await month.screenshot({
    style: '[data-travel-map] { opacity: 0 !important; }',
  });
  expect(visible.equals(withoutMap)).toBe(true);
});

test('returning to Singapore uncovers the year before the next scroll frame', async ({
  page,
}) => {
  const start = new Date('2026-12-14T12:30:00+08:00');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(+start + 1000));
  await openPage(page);
  const scroller = list(page);
  for (const key of ['Home', 'Enter']) {
    await scroller.getByRole('button').first().press('End');
    // Native scroll events can arrive after the first simulated frame.
    await expect
      .poll(async () => {
        await page.clock.runFor(32);
        return scroller.getAttribute('data-before');
      })
      .toBe('true');
    if (key === 'Enter') await pressTab(page);
    await page.keyboard.press(key);
    await expect(scroller).toBeFocused();
    expect(await scroller.getAttribute('data-before')).toBe('false');
  }
});

test('increased text spacing keeps the country and map pin visible in short landscape', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 232 });
  await openPage(page);
  await page.addStyleTag({
    content: `
      * { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; }
      p { margin-bottom: 2em !important; }
    `,
  });
  await row(page, 'mount-maunganui-2024-10').getByRole('button').press('Enter');
  const status = page.getByRole('status');
  for (const [width, height] of [
    [568, 232],
    [844, 301],
    [320, 256],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(status).toContainText('Mount Maunganui');
    await expect(status.getByText('New Zealand')).toBeInViewport({ ratio: 1 });
    await expect(map(page).locator('[data-selected-pin]')).toBeVisible();
    const clearance = await status.evaluate(
      (el) =>
        el.getBoundingClientRect().top -
        (document.querySelector('header')?.getBoundingClientRect().bottom ?? 0)
    );
    expect(clearance).toBeGreaterThanOrEqual(32);
  }
});

test('keyboard focus stays clear of the history fades', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page);
  const rows = list(page).getByRole('button');
  await rows.first().focus();
  const checkFocus = async () => {
    const focused = list(page).locator('button:focus-visible');
    await expect(focused).toHaveCount(1);
    await expect
      .poll(() =>
        list(page).evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const target = document.activeElement?.getBoundingClientRect();
          if (!target) return false;
          return (
            target.top >= rect.top + (el.dataset.before === 'true' ? 38 : 6) &&
            target.bottom <=
              rect.bottom - (el.dataset.after === 'true' ? 23 : 0)
          );
        })
      )
      .toBe(true);
  };
  await page.keyboard.press('Enter');
  await checkFocus();
  for (const direction of ['forward', 'backward'] as const) {
    for (let i = 0; i < 9; i++) {
      await pressTab(page, direction);
      await checkFocus();
    }
  }
  await page.keyboard.press('End');
  await checkFocus();
});

test('refreshes cached positions after resizing and changing text spacing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPage(page);
  await scrollToVisit(page, history[Math.floor(history.length / 2)].id);
  await page.setViewportSize({ width: 320, height: 844 });
  await page.addStyleTag({
    content:
      '[data-visit] button { line-height: 1.5; letter-spacing: .12em; word-spacing: .16em; }',
  });
  for (const visit of history.slice(-3)) await scrollToVisit(page, visit.id);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const visit of history.slice(1, 4)) await scrollToVisit(page, visit.id);
  expect(await page.evaluate(() => document.scrollingElement?.scrollTop)).toBe(
    0
  );
});

test('forwards wheel and touch gestures from the map while preserving browser gestures', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page);
  await page.mouse.move(195, 230);
  await page.mouse.wheel(0, 160);
  await expect
    .poll(() => list(page).evaluate((el) => el.scrollTop))
    .toBeGreaterThan(100);
  const before = await list(page).evaluate((el) => el.scrollTop);
  await map(page).dispatchEvent('wheel', {
    deltaY: 100,
    ctrlKey: true,
    bubbles: true,
    cancelable: true,
  });
  await map(page).dispatchEvent('wheel', {
    deltaY: 10,
    deltaX: 100,
    bubbles: true,
    cancelable: true,
  });
  expect(await list(page).evaluate((el) => el.scrollTop)).toBe(before);
  // Exercise touch handling even on desktop Firefox, which has no Touch constructor.
  await map(page).evaluate((element) => {
    for (const [type, touches] of [
      ['touchstart', [{ clientX: 180, clientY: 300 }]],
      ['touchmove', [{ clientX: 180, clientY: 180 }]],
      ['touchend', []],
    ] as const) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'touches', { value: touches });
      element.dispatchEvent(event);
    }
  });
  await expect
    .poll(() => list(page).evaluate((el) => el.scrollTop))
    .toBeGreaterThan(before);
  expect(await page.evaluate(() => document.scrollingElement?.scrollTop)).toBe(
    0
  );
});

test('updates selection when rows resize in the same frame as a scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPage(page);
  const target = history[Math.floor(history.length / 2)];
  await row(page, target.id).evaluate((element) => {
    const scroller = element.closest<HTMLElement>(
      '[aria-label="Scrollable travel history"]'
    );
    if (!scroller) throw new Error('Missing travel list');
    for (const button of scroller.querySelectorAll('button'))
      button.style.minHeight = '120px';
    const bounds = element.getBoundingClientRect();
    scroller.scrollTop +=
      bounds.top - scroller.getBoundingClientRect().top - 32;
  });
  await expect(row(page, target.id).getByRole('button')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
});

test('preloads the map only on whereabouts and renders the record without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
  });
  try {
    const page = await context.newPage();
    await page.goto('/');
    await expect(
      page.locator('link[rel="preload"][href="/world-map.svg"]')
    ).toHaveCount(0);
    await page.goto('/whereabouts');
    await expect(
      page.locator(
        'head link[rel="preload"][href="/world-map.svg"][as="image"]'
      )
    ).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://wentjun.com/whereabouts'
    );
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      current.city
    );
    await expect(list(page).locator('[data-visit]')).toHaveCount(
      history.length
    );
    await expect(list(page).getByRole('button')).toHaveCount(0);
    await expect(row(page, history[0].id)).toContainText(history[0].city);
    await expect(map(page).locator('noscript svg')).toBeVisible();
    const last = history[history.length - 1];
    await row(page, last.id).scrollIntoViewIfNeeded();
    await expect(row(page, last.id)).toBeInViewport();
  } finally {
    await context.close();
  }
});

for (const width of [320, 768, 1024, 1440]) {
  test(`has accessible controls and no overflow at ${width}px`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 900 });
    await openPage(page);
    await row(page, history[2].id).getByRole('button').click();
    await page.getByRole('link', { name: 'Skip to content' }).focus();
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const violations = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: typeof import('axe-core') }).axe;
      const result = await axe.run(document, {
        runOnly: {
          type: 'tag',
          values: [
            'wcag2a',
            'wcag2aa',
            'wcag21a',
            'wcag21aa',
            'wcag22aa',
            'best-practice',
          ],
        },
      });
      return result.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      }));
    });
    expect(violations).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(width);
    expect(errors).toEqual([]);
  });
}

test('keeps pins anchored to the map during interrupted pans', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPage(page);
  const initial = await map(page)
    .locator(`[data-place-id="${current.id}"]`)
    .elementHandle();
  if (!initial) throw new Error('Missing current pin');
  for (const visit of history.slice(0, 3)) {
    await row(page, visit.id).getByRole('button').click();
    const measurements = await page.evaluate(async (place) => {
      const image = document.querySelector('[data-travel-map] svg image');
      const pin = document.querySelector<HTMLElement>(
        `[data-travel-map] [data-place-id="${place.id}"]`
      );
      if (!image || !pin) throw new Error('Missing map geometry');
      const samples = [];
      for (let i = 0; i < 8; i++) {
        await new Promise(requestAnimationFrame);
        const land = image.getBoundingClientRect();
        const point = {
          x: land.x + ((place.longitude + 180) / 360) * land.width,
          y: land.y + ((90 - place.latitude) / 180) * land.height,
        };
        const bounds = pin.getBoundingClientRect();
        samples.push(
          Math.hypot(
            point.x - bounds.x - bounds.width / 2,
            point.y - bounds.y - bounds.height / 2
          )
        );
      }
      return samples;
    }, current);
    expect(Math.max(...measurements)).toBeLessThan(1);
    expect(await initial.evaluate((el) => el.isConnected)).toBe(true);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const visit = history[history.length - 1];
  await row(page, visit.id).getByRole('button').click();
  await expect(map(page).locator('[data-selected-pin]')).toHaveAttribute(
    'data-place-id',
    visit.id
  );
  expect(
    await map(page)
      .locator('[data-selected-pin]')
      .evaluate((el) => {
        if (!el.parentElement) throw new Error('Missing map camera');
        return getComputedStyle(el.parentElement).transitionDuration;
      })
  ).toBe('0s');
});

for (const width of [390, 1440]) {
  test(`places the initial pin correctly without a post-load shift at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      const observer = new MutationObserver(() => {
        const pin = document.querySelector(
          '[data-travel-map] [data-current="true"]'
        );
        if (!pin) return;
        const bounds = pin.getBoundingClientRect();
        Reflect.set(window, '__firstTravelPin', {
          x: bounds.x + bounds.width / 2,
          y: bounds.y + bounds.height / 2,
        });
        observer.disconnect();
      });
      observer.observe(document, { childList: true, subtree: true });
    });
    await openPage(page);
    const displacement = await page.evaluate(async () => {
      const initial = Reflect.get(window, '__firstTravelPin') as
        | { x: number; y: number }
        | undefined;
      const pin = document.querySelector(
        '[data-travel-map] [data-current="true"]'
      );
      if (!initial || !pin) throw new Error('Initial pin was not observed');
      const samples = [];
      for (let i = 0; i < 8; i++) {
        await new Promise(requestAnimationFrame);
        const bounds = pin.getBoundingClientRect();
        samples.push(
          Math.hypot(
            initial.x - bounds.x - bounds.width / 2,
            initial.y - bounds.y - bounds.height / 2
          )
        );
      }
      return Math.max(...samples);
    });
    expect(displacement).toBeLessThan(1);
  });
}
