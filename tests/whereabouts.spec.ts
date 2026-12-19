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
const list = (page: Page) => page.getByRole('main', { name: 'Travel journal' });
const row = (page: Page, id: string) => page.locator(`[data-visit="${id}"]`);
const stop = (page: Page, id: string) =>
  page.locator(`button[data-stop="${id}"]`);
const map = (page: Page) => page.getByRole('figure', { name: 'Map of places' });

async function openPage(page: Page) {
  await page.goto('/whereabouts');
  await expect(map(page).locator('[data-place-id]')).toHaveCount(pinCount);
  await page.evaluate(() => document.fonts.ready);
}

async function scrollToJourney(page: Page, id: string, offset = 20) {
  await row(page, id).evaluate((element, offset) => {
    const list = element.closest('main');
    const entry = element.closest<HTMLElement>('[data-trip]');
    if (!list || !entry) throw new Error('Missing travel list');
    list.scrollTop = Math.max(
      60,
      entry.offsetTop - Math.min(list.clientHeight * 0.31, 114) + offset
    );
  }, offset);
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
    'Whereabouts'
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

test('keeps every visit searchable, grouped with its own date and country', async ({
  page,
  browserName,
}) => {
  await openPage(page);
  await expect(page.getByRole('status')).toContainText('Currently in');
  const items = await list(page)
    .locator('[data-visit]')
    .evaluateAll((rows) =>
      rows.map((r) => ({
        id: r.getAttribute('data-visit'),
        name: r.querySelector('button')?.getAttribute('aria-label'),
      }))
    );
  expect(items.map((item) => item.id).sort()).toEqual(
    history.map((v) => v.id).sort()
  );
  for (const v of history) {
    expect(items.find((item) => item.id === v.id)?.name).toContain(
      `${v.city}, ${v.country}, ${monthLabel(v.month)}`
    );
  }
  await expect(
    list(page).getByRole('heading', { level: 2 }).first()
  ).toHaveText('Singapore');
  const italy = list(page).locator('[data-trip="trip:italy-2026"]');
  await expect(italy.getByRole('heading')).toHaveText('Italy');
  await expect(italy).toContainText('Oct – Nov 2026');
  await expect(italy.locator('[data-stop]')).toHaveText([
    'Lazise',
    'Urtijëi',
    "Cortina d'Ampezzo",
    'Vicenza',
    'Venice',
    'Sirmione',
    'Milan',
  ]);
  await expect(stop(page, 'stockholm-2016-08')).toHaveAccessibleDescription(
    'Lived here'
  );
  await expect(map(page).locator('path[data-country]')).toHaveCount(
    countries.length
  );
  await expect(page.locator('header a')).toHaveCount(1);
  if (browserName === 'chromium') {
    expect(
      await page.evaluate(() =>
        (window as unknown as Window & { find: (s: string) => boolean }).find(
          'Stockholm'
        )
      )
    ).toBe(true);
    // Chromium's window.find selects the match without scrolling.
    expect(
      await page.evaluate(
        () => document.getSelection()?.anchorNode?.parentElement?.dataset.stop
      )
    ).toBe('stockholm-2016-08');
  }
});

for (const visit of history) {
  if (!('note' in visit) || typeof visit.note !== 'string') continue;
  const note = visit.note;
  test(`displays the selected note for ${visit.id} as plain text`, async ({
    page,
  }) => {
    await openPage(page);
    await stop(page, visit.id).click();
    await expect(list(page).getByText(note, { exact: true })).toBeVisible();
    await expect(page.getByRole('status')).toContainText(note);
  });
}

test('refreshes future markers and the selected status on a UTC month change', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-10-31T23:59:00Z'));
  await openPage(page);
  const id = 'milan-2026-11';
  await stop(page, id).click();
  await expect(page.getByRole('status')).toContainText(
    'Heading to Milan, Italy · November 2026'
  );
  await expect(row(page, id)).toContainText('Planned');
  await expect(row(page, 'lazise-2026-10')).not.toContainText('Planned');
  await page.clock.setFixedTime(new Date('2026-11-01T00:01:00Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('status')).toContainText(
    'Was in Milan, Italy · November 2026'
  );
  await expect(stop(page, id)).toHaveAttribute('aria-pressed', 'true');
  await expect(row(page, id)).not.toContainText('Planned');
});

test('refreshes a continuously open tab across midnight UTC without losing selection', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-10-31T23:59:00Z') });
  await openPage(page);
  const visit = stop(page, 'milan-2026-11');
  await visit.click();
  await expect(page.getByRole('status')).toContainText('Heading to Milan');
  await page.clock.fastForward('01:01');
  await expect(page.getByRole('status')).toContainText('Was in Milan');
  await expect(visit).toHaveAttribute('aria-pressed', 'true');
});

test('date jump keeps keyboard context', async ({ page }) => {
  await page.goto('/whereabouts');
  await page.locator('[data-stop="milan-2026-11"]').click();
  await page.locator('[data-to="milan-2017-06"]').click();
  await expect(page.locator('[data-stop="milan-2017-06"]')).toBeFocused();
  await pressTab(page);
  await expect(page.locator('[data-stop="verona-2017-06"]')).toBeFocused();
  await expect(stop(page, 'milan-2017-06')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await page.locator('[data-to="milan-2026-11"]').press('Enter');
  await expect(stop(page, 'milan-2026-11')).toBeFocused();
});

test('country headings recall the chosen stop and its linked return', async ({
  page,
}) => {
  await openPage(page);
  await stop(page, 'venice-2026-11').click();
  await stop(page, 'guangzhou-2026-08').click();
  await list(page).locator('[data-trip="trip:italy-2026"] h2 button').click();
  await expect(stop(page, 'venice-2026-11')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await page.locator('[data-to="venice-2017-06"]').press('Enter');
  await expect(stop(page, 'venice-2017-06')).toBeFocused();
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
    await expect(page.getByRole('status')).toContainText(visit.city);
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
      await expect(visit).toBeInViewport({ ratio: 0.95 });
      await expect(visit).toBeFocused();
      await expect(visit).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('status')).toContainText('Hualien');
    }
  });

  test(`free scrolling crosses journey boundaries in both directions at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await openPage(page);
    const panel = list(page);
    const entries = panel.locator('[data-trip]');
    const length = await entries.count();
    for (const i of [
      ...Array.from({ length }, (_, i) => i),
      ...Array.from({ length: 4 }, (_, i) => length - i - 2),
    ]) {
      const entry = entries.nth(i);
      const id = await entry
        .locator('[data-visit]')
        .first()
        .getAttribute('data-visit');
      if (!id) throw new Error('Missing visit');
      await scrollToJourney(page, id);
      await expect(entry.locator('[aria-pressed=true]')).toHaveCount(1);
    }
    await panel.evaluate((el) => {
      el.scrollTop = 0;
    });
    await expect(page.getByRole('status')).toContainText('Currently in');
    expect(
      await page.evaluate(() => document.scrollingElement?.scrollTop)
    ).toBe(0);
    await expect(map(page)).toBeInViewport();
  });

  test(`reading line uses the lesser of 31% and 114px at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 720 });
    await openPage(page);
    for (const offset of [-3, 3, -3]) {
      await scrollToJourney(page, 'guangzhou-2026-08', offset);
      await expect(
        stop(page, offset < 0 ? 'lazise-2026-10' : 'guangzhou-2026-08')
      ).toHaveAttribute('aria-pressed', 'true');
    }
  });
}

test('text reflow follows free scrolling away from an old keyboard focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page);
  const previous = stop(page, 'milan-2026-11');
  await previous.press('Enter');
  await expect(previous).toHaveAttribute('aria-pressed', 'true');
  await scrollToJourney(page, 'paris-2017-07');
  const selected = stop(page, 'paris-2017-07');
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  await expect(previous).toBeFocused();
  await expect(previous).not.toBeInViewport();
  await page.addStyleTag({ content: 'html {font-size:200%}' });
  await expect(selected).toHaveCSS('font-size', '34px');
  await expect(selected).toBeInViewport();
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  await expect(previous).toBeFocused();
  await expect(previous).not.toBeInViewport();
});

test('text reflow keeps visible Tab focus independent of selection', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page);
  const selected = stop(page, 'milan-2026-11');
  await selected.press('Enter');
  await pressTab(page);
  const focus = page.locator('[data-to="milan-2017-06"]');
  await expect(focus).toBeFocused();
  await expect(focus).toBeInViewport();
  await page.addStyleTag({ content: 'html {font-size:200%}' });
  await expect(selected).toHaveCSS('font-size', '34px');
  await expect(focus).toBeInViewport();
  await expect(focus).toBeFocused();
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
});

test('resizing text preserves a visit reached by free scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPage(page);
  await scrollToJourney(page, 'goreme-2025-05');
  const selected = stop(page, 'goreme-2025-05');
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  const offset = () => list(page).evaluate((el) => el.scrollTop);
  const before = await offset();
  const zoom = await page.addStyleTag({ content: 'html {font-size:200%}' });
  await expect.poll(offset).toBeGreaterThan(before);
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
  const enlarged = await offset();
  await zoom.evaluate((el) => el.parentNode?.removeChild(el));
  await expect.poll(offset).toBeLessThan(enlarged);
  await expect(selected).toHaveAttribute('aria-pressed', 'true');
});

test('larger text and short landscape preserve the selected stop and pin', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page);
  const visit = stop(page, 'mount-maunganui-2024-10');
  await visit.press('Enter');
  for (const scale of [1.25, 1.5, 2]) {
    await page.addStyleTag({ content: `html {font-size:${scale * 100}%}` });
    await expect(visit).toHaveCSS('font-size', `${17 * scale}px`);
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
    await expect(visit).toBeInViewport();
    await expect(map(page).locator('[data-selected-pin]')).toBeVisible();
    await expect
      .poll(() =>
        list(page).evaluate((list) => list.scrollWidth - list.clientWidth)
      )
      .toBe(0);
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

test('selected journey resists residual scrolling until interrupted', async ({
  page,
}) => {
  await openPage(page);
  await stop(page, 'busan-2026-05').click();
  await list(page).evaluate((el) => {
    el.scrollTop += 8;
  });
  await expect(page.locator('[data-atlas]')).toHaveAttribute(
    'data-pace',
    /fast|slow/
  );
  await expect(stop(page, 'busan-2026-05')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await scrollToJourney(page, 'goreme-2025-05');
  await expect(stop(page, 'goreme-2025-05')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(page.locator('[data-atlas]')).toHaveAttribute(
    'data-pace',
    'idle'
  );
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
          const style = getComputedStyle(el);
          return (
            target.top >=
              rect.top + parseFloat(style.getPropertyValue('--fade-top')) &&
            target.bottom <=
              rect.bottom - parseFloat(style.getPropertyValue('--fade-bottom'))
          );
        })
      )
      .toBe(true);
  };
  await page.keyboard.press('Enter');
  await checkFocus();
  for (const direction of ['forward', 'backward'] as const) {
    for (let i = 0; i < 18; i++) {
      await pressTab(page, direction);
      await checkFocus();
      await expect(page.getByRole('status')).toContainText('Currently in');
    }
  }
  await page.keyboard.press('End');
  await checkFocus();
});

test('recomputes the reading line after text spacing changes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await openPage(page);
  await page.addStyleTag({
    content:
      '* { line-height:1.5 !important;letter-spacing:.12em!important; word-spacing:.16em!important; } p { margin-bottom:2em!important }',
  });
  for (const id of ['perth-2025-10', 'paris-2017-07', 'tallinn-2016-09']) {
    await scrollToJourney(page, id);
    await expect(stop(page, id)).toHaveAttribute('aria-pressed', 'true');
    await expect(stop(page, id)).toBeInViewport();
  }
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
  // A second finger hands control back to the browser for pinch zoom.
  const pinchAllowed = await map(page).evaluate((element) => {
    const touches = [
      { clientX: 180, clientY: 300 },
      { clientX: 220, clientY: 180 },
    ];
    for (const type of ['touchstart', 'touchmove', 'touchend']) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'touches', {
        value:
          type === 'touchstart'
            ? touches.slice(0, 1)
            : type === 'touchmove'
              ? touches
              : [],
      });
      if (!element.dispatchEvent(event)) return false;
    }
    return true;
  });
  expect(pinchAllowed).toBe(true);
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
  await openPage(page);
  const id = 'perth-2025-10';
  await row(page, id).evaluate((el) => {
    const list = el.closest('main');
    const entry = el.closest<HTMLElement>('[data-trip]');
    if (!list || !entry) throw Error('Missing journey');
    for (const button of list.querySelectorAll('button'))
      button.style.minHeight = '120px';
    list.scrollTop = entry.offsetTop - 32;
  });
  await expect(stop(page, id)).toHaveAttribute('aria-pressed', 'true');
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
      'Whereabouts'
    );
    await expect(list(page).locator('[data-visit]')).toHaveCount(
      history.length
    );
    await expect(list(page).getByRole('button')).toHaveCount(0);
    await expect(row(page, history[0].id)).toContainText(history[0].city);
    await expect(row(page, 'milan-2026-11')).toContainText('November 2026');
    await expect(row(page, 'lazise-2026-10')).toContainText('October 2026');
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
