import { expect, type Page, test } from '@playwright/test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import travel from '../content/travel.json';
import Journal from '../src/components/whereabouts/journal';
import { buildJourneys } from '../src/components/whereabouts/journeys';
import { useTravelStory } from '../src/components/whereabouts/use-travel-story';
import { pressTab } from './keyboard';

const history = [...travel.visits].sort((a, b) =>
  b.month.localeCompare(a.month)
);
const current = travel.currentLocation;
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
const map = (page: Page) => page.locator('[data-travel-map]');

async function openPage(page: Page) {
  await page.goto('/whereabouts');
  await expect(map(page).locator('[data-place]')).toHaveCount(pinCount);
  await page.evaluate(() => document.fonts.ready);
}

async function scrollToJourney(page: Page, id: string, offset = 20) {
  await row(page, id).evaluate((element, offset) => {
    const list = element.closest('main');
    const entry = element.closest<HTMLElement>('[data-trip]');
    if (!list || !entry) throw new Error('Missing travel list');
    const top =
      list.querySelector<HTMLElement>('[data-journal-top]')?.offsetHeight ?? 0;
    const bottom =
      list.querySelector<HTMLElement>('[data-journal-bottom]')?.offsetHeight ??
      0;
    const height = list.clientHeight - top - bottom;
    list.scrollTop = Math.max(
      60,
      entry.offsetTop - top - Math.min(height * 0.31, 114) + offset
    );
  }, offset);
}

test.use({ contextOptions: { reducedMotion: 'reduce' } });

for (const [key, id] of [
  ['ArrowDown', 'lazise-2026-10'],
  ['ArrowRight', 'lazise-2026-10'],
  ['End', 'stockholm-2016-08'],
]) {
  test(`fresh load accepts ${key} without moving focus on arrival`, async ({
    page,
  }) => {
    await openPage(page);
    await expect(page.locator('body')).toBeFocused();
    await page.keyboard.press(key);
    await expect(stop(page, id)).toBeFocused();
    await expect(stop(page, id)).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Home');
    await expect(stop(page, current.id)).toBeFocused();
  });
}

test('fresh load pages through the readable journal and preserves native button activation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await openPage(page);
  const panel = list(page);
  const y = () => panel.evaluate((el) => el.scrollTop);
  await page.keyboard.press('PageDown');
  await expect.poll(y).toBeGreaterThan(250);
  expect(await y()).toBeLessThan(380);
  await expect(stop(page, current.id)).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('PageUp');
  await expect.poll(y).toBe(0);
  await page.keyboard.press('Space');
  await expect.poll(y).toBeGreaterThan(250);
  await page.keyboard.press('Shift+Space');
  await expect.poll(y).toBe(0);
  await page.keyboard.press('Control+ArrowDown');
  await expect(page.locator('body')).toBeFocused();
  await pressTab(page);
  await expect(
    page.getByRole('link', { name: 'Skip to content' })
  ).toBeFocused();
  await stop(page, 'venice-2026-11').press('Space');
  await expect(stop(page, 'venice-2026-11')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(panel).toHaveJSProperty('scrollTop', 0);
});

test('multi-country captions identify the selected country even within one month', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page);
  const caption = page.locator('[data-map-caption]');
  // A single-country trip with a visible date needs no caption.
  await stop(page, 'guangzhou-2026-08').click();
  await expect(stop(page, 'guangzhou-2026-08')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(caption).toHaveCount(0);
  for (const [id, label] of [
    ['corniglia-2017-07', 'Italy · July 2017'],
    ['vatican-city-2017-08', 'Vatican City · August 2017'],
    ['berlin-2017-07', 'Germany · July 2017'],
    ['vienna-2017-07', 'Austria · July 2017'],
  ]) {
    await stop(page, id).press('Enter');
    await expect(caption).toHaveText(label);
  }
});

test('large country captions clear the pin and both phone controls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await openPage(page);
  await page.addStyleTag({ content: 'html {font-size:200%}' });
  const caption = page.locator('[data-map-caption]');
  for (const id of [
    'kiruna-2017-02',
    'rheinwald-2017-06',
    'vatican-city-2017-08',
  ]) {
    await stop(page, id).press('Enter');
    await expect(page.locator('[data-selected-pin]')).toHaveAttribute(
      'data-place',
      id
    );
    await expect
      .poll(() =>
        caption.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const bounds = (selector: string) =>
            document.querySelector(selector)?.getBoundingClientRect();
          const pin = bounds('[data-selected-pin]'),
            map = bounds('[data-travel-map]');
          if (
            !pin ||
            !map ||
            rect.bottom > map.bottom ||
            rect.right > map.right ||
            rect.left < map.left ||
            rect.top < map.top
          )
            return false;
          for (const selector of ['header a', 'footer button']) {
            const target = bounds(selector);
            if (
              target &&
              rect.left < target.right &&
              rect.right > target.left &&
              rect.top < target.bottom &&
              rect.bottom > target.top
            )
              return false;
          }
          const x = pin.left + pin.width / 2,
            y = pin.top + pin.height / 2;
          return (
            Math.hypot(
              Math.max(0, rect.left - x, x - rect.right),
              Math.max(0, rect.top - y, y - rect.bottom)
            ) >= 18
          );
        })
      )
      .toBe(true);
  }
});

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
  await expect(map(page).locator('[data-place]')).toHaveCount(pinCount);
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

const noteVisit = {
  id: 'oslo-2022-04',
  month: '2022-04',
  city: 'Oslo',
  country: 'Norway',
  latitude: 59.91,
  longitude: 10.75,
  note: 'Rain & <b>snow</b>',
};
const groups = buildJourneys([noteVisit]);
function JournalFixture({
  interactive,
  selectedId,
}: {
  interactive: boolean;
  selectedId: string;
}) {
  const reader = useTravelStory(groups, current);
  return createElement(Journal, {
    groups,
    reader: { ...reader, selectedId },
    currentMonth: '2026-12',
    interactive,
  });
}

test('renders a note as plain text in static and selected visits only', async ({
  page,
}) => {
  const render = (interactive: boolean, selectedId: string) =>
    page.setContent(
      renderToStaticMarkup(
        createElement(JournalFixture, { interactive, selectedId })
      )
    );
  await render(false, current.id);
  await expect(row(page, noteVisit.id)).toContainText(noteVisit.note);
  await render(true, current.id);
  await expect(list(page)).not.toContainText(noteVisit.note);
  await render(true, noteVisit.id);
  await expect(
    list(page).getByText(noteVisit.note, { exact: true })
  ).toBeVisible();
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
    await expect(map(page).locator('canvas[data-country]')).toHaveAttribute(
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

test('wheel scrolling follows the journal after Tab leaves the selection offscreen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page);
  const home = stop(page, current.id);
  await home.press('Enter');
  const perth = stop(page, 'perth-2025-10');
  for (
    let i = 0;
    i < 40 && !(await perth.evaluate((el) => el === document.activeElement));
    i++
  )
    await pressTab(page);
  await expect(perth).toBeFocused();
  await expect(perth).toBeInViewport();
  // The full scrollport includes the map, where the journal is masked.
  const edge = await list(page)
    .locator('[data-journal-top]')
    .evaluate((el) => el.getBoundingClientRect().bottom);
  const origin = await home.boundingBox();
  const focus = await perth.boundingBox();
  if (!origin || !focus) throw new Error('Missing journal controls');
  expect(origin.y + origin.height).toBeLessThanOrEqual(edge);
  expect(focus.y).toBeGreaterThanOrEqual(edge);
  await expect(home).toHaveAttribute('aria-pressed', 'true');
  const guangzhou = stop(page, 'guangzhou-2026-08');
  const delta = await guangzhou.evaluate((el) => {
    const entry = el.closest<HTMLElement>('[data-trip]');
    const main = el.closest('main');
    if (!entry || !main) throw new Error('Missing journey');
    return (
      entry.getBoundingClientRect().top -
      (main.querySelector('[data-journal-top]')?.getBoundingClientRect()
        .bottom ?? 0) -
      50
    );
  });
  expect(delta).toBeLessThan(-48);
  await page.mouse.move(195, 230);
  await page.mouse.wheel(0, delta);
  await expect(guangzhou).toBeInViewport();
  await expect(guangzhou).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(() => guangzhou.evaluate((el) => el.getBoundingClientRect().top))
    .toBeGreaterThanOrEqual(edge);
});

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
  const other = atlas.locator('[data-place]:not([data-selected-pin])').first();
  await expect(atlas.locator(':scope > canvas')).toBeHidden();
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
          const top = el
            .querySelector('[data-journal-top]')
            ?.getBoundingClientRect().bottom;
          const bottom = el
            .querySelector('[data-journal-bottom]')
            ?.getBoundingClientRect().top;
          const target = document.activeElement?.getBoundingClientRect();
          if (!target || top === undefined || bottom === undefined)
            return false;
          const style = getComputedStyle(el);
          return (
            target.top >=
              top + parseFloat(style.getPropertyValue('--fade-top')) &&
            target.bottom <=
              bottom - parseFloat(style.getPropertyValue('--fade-bottom'))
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

for (const [width, height] of [
  [390, 844],
  [844, 390],
  [1440, 900],
]) {
  test(`the map shares the native journal scroller at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await openPage(page);
    const panel = list(page);
    const box = await map(page).boundingBox();
    if (!box) throw new Error('Missing map');
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, 460);
    await expect
      .poll(() => panel.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(300);
    await expect(stop(page, current.id)).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    await expect(page.locator('[data-atlas]')).toHaveAttribute(
      'data-pace',
      'idle'
    );
    const before = await page.getByRole('status').textContent();
    const hit = await page.evaluate(
      ({ x, y }) => {
        const target = document.elementFromPoint(x, y);
        return [!!target?.closest('main'), !!target?.closest('button')];
      },
      { x, y }
    );
    expect(hit).toEqual([true, false]);
    await page.mouse.click(x, y);
    await expect(page.getByRole('status')).toHaveText(before ?? '');
    expect(await map(page).boundingBox()).toEqual(box);
    expect(
      await page.evaluate(() => document.scrollingElement?.scrollTop)
    ).toBe(0);
  });
}

test('native touch drags on the map and journal move the same list and allow pinch zoom', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'Touch drags use the Chromium input protocol'
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page);
  const input = await page.context().newCDPSession(page);
  await input.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    mobile: true,
    deviceScaleFactor: 1,
  });
  await input.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const panel = list(page);
  const offset = () => panel.evaluate((el) => el.scrollTop);
  for (const start of [270, 720]) {
    const before = await offset();
    for (let i = 0; i <= 7; i++) {
      await input.send('Input.dispatchTouchEvent', {
        type: i === 0 ? 'touchStart' : i === 7 ? 'touchEnd' : 'touchMove',
        touchPoints: i === 7 ? [] : [{ x: 175, y: start - i * 20 }],
      });
    }
    await expect.poll(offset).toBeGreaterThan(before + 50);
    await expect(page.locator('[data-atlas]')).toHaveAttribute(
      'data-pace',
      'idle'
    );
  }
  await input.send('Input.synthesizePinchGesture', {
    x: 190,
    y: 190,
    scaleFactor: 1.5,
    gestureSourceType: 'touch',
  });
  await expect
    .poll(() => page.evaluate(() => window.visualViewport?.scale))
    .toBeGreaterThan(1);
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
    list.scrollTop =
      entry.offsetTop -
      (list.querySelector<HTMLElement>('[data-journal-top]')?.offsetHeight ??
        0) -
      32;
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
    await expect(row(page, 'milan-2026-11').locator('time')).toBeVisible();
    await expect(row(page, 'milan-2026-11')).toContainText('November 2026');
    await expect(row(page, 'lazise-2026-10')).toContainText('October 2026');
    await expect(map(page).locator('svg[data-fallback]')).toBeVisible();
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

test('names an offscreen Paris without moving the ring', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/whereabouts');
  const city = page.locator('[data-stop="paris-2017-07"]');
  await city.click();
  const ring = page.locator('[data-selected-pin]');
  const before = await ring.boundingBox();
  await city.evaluate((el) => {
    const journal = el.closest('main');
    if (!journal) throw new Error('Missing journal');
    journal.scrollBy(
      0,
      el.getBoundingClientRect().bottom -
        (journal.querySelector('[data-journal-top]')?.getBoundingClientRect()
          .bottom ?? 0) +
        2
    );
  });
  await expect(page.locator('[data-map-caption]')).toHaveText(
    'Paris, France · July 2017'
  );
  await expect(ring).toHaveAttribute('data-place', 'paris-2017-07');
  expect(await ring.boundingBox()).toEqual(before);
});
for (const width of [390, 1440]) {
  test(`places the initial pin correctly without a post-load shift at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      const observer = new MutationObserver(() => {
        const pin = document.querySelector(
          '[data-travel-map] [data-selected-pin]'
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
        '[data-travel-map] [data-selected-pin]'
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

test('the first home selection observes the journal fade immediately after hydration', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page);
  const caption = page.locator('[data-map-caption]');
  await expect(caption).toHaveCount(0);
  await list(page).evaluate((el) => {
    el.scrollTop = 12;
  });
  await expect(caption).toHaveText('Singapore', { timeout: 1000 });
  await list(page).evaluate((el) => {
    el.scrollTop = 0;
  });
  await expect(caption).toHaveCount(0);
});

test('short city names stay whole on phones', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/whereabouts');
  const venice = page.locator('[data-stop="venice-2026-11"]');
  await expect(venice).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect((await venice.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  expect(
    await venice.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getClientRects().length;
    })
  ).toBe(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Whereabouts'
  );
});

test('a wide caption clears the journal text in side-by-side layout', async ({
  page,
}) => {
  await page.setViewportSize({ width: 480, height: 320 });
  await openPage(page);
  // Simulate a city that fills the maximum caption width at larger text sizes.
  await page.addStyleTag({
    content: 'html {font-size:200%} [data-map-caption] {width:100% !important}',
  });
  await stop(page, 'venice-2026-11').click();
  const readingEdge = await list(page)
    .locator('[data-entry]')
    .first()
    .evaluate((el) => el.getBoundingClientRect().right);
  const caption = page.locator('[data-map-caption]');
  await expect(caption).toBeVisible();
  const bounds = await caption.boundingBox();
  if (!bounds) throw new Error('Missing caption');
  expect(bounds.x).toBeGreaterThanOrEqual(readingEdge);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(480);
});

async function withStaticJournal<T>(
  page: Page,
  dates: 'collapsed' | 'inline',
  inspect: () => Promise<T>
) {
  await page.setViewportSize({ width: 390, height: 844 });
  let release = () => {};
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/_next/static/**/*.js*', async (route) => {
    await ready;
    await route.continue();
  });
  try {
    await page.goto('/whereabouts', { waitUntil: 'commit' });
    await expect(row(page, 'venice-2026-11')).toBeVisible();
    if (dates === 'collapsed') {
      // Keep the initial layout even on a busy worker.
      await page.addStyleTag({
        content: 'main { animation: none !important }',
      });
    }
    await expect(
      row(page, 'venice-2026-11').locator('time').locator('..')
    ).toHaveCSS('position', dates === 'collapsed' ? 'absolute' : 'static');
    await list(page).evaluate((el) =>
      document.fonts
        .load(`17px ${getComputedStyle(el).fontFamily}`)
        .then(() => true)
    );
    await expect(list(page).getByRole('button')).toHaveCount(0);
    return await inspect();
  } finally {
    release();
  }
}

test('the journal holds its position as plain text becomes controls', async ({
  page,
}) => {
  const entries = list(page).locator('[data-entry]');
  const positions = () =>
    entries.evaluateAll((els) =>
      els.slice(0, 4).map((el) => Math.round(el.getBoundingClientRect().top))
    );
  const before = await withStaticJournal(page, 'collapsed', positions);
  await expect(stop(page, 'venice-2026-11')).toBeVisible();
  expect(await positions()).toEqual(before);
});

for (const dates of ['collapsed', 'inline'] as const) {
  test(`hydration keeps the journey scrolled to with ${dates} dates`, async ({
    page,
  }) => {
    const id = 'paris-2017-07';
    await withStaticJournal(page, dates, async () => {
      await scrollToJourney(page, id);
      await expect(row(page, id)).toBeInViewport();
    });
    await expect(stop(page, id)).toHaveAttribute('aria-pressed', 'true');
    await expect(stop(page, id)).toBeInViewport();
    await expect(map(page).locator('[data-selected-pin]')).toHaveAttribute(
      'data-place',
      id
    );
  });
}

test('rotating after a date jump keeps focus without resize loops', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page);
  await stop(page, 'milan-2026-11').press('Enter');
  await page.locator('[data-to="milan-2017-06"]').click();
  const target = stop(page, 'milan-2017-06');
  for (const [width, height] of [
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport({ ratio: 1 });
    await expect(target).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        )
    );
  }
  expect(errors).toEqual([]);
});

test('a failed script load leaves the full dates readable', async ({
  page,
}) => {
  await page.route('**/_next/static/**/*.js*', (route) => route.abort());
  await page.goto('/whereabouts');
  await expect(list(page).getByRole('button')).toHaveCount(0);
  const date = row(page, 'venice-2026-11').locator('time');
  await expect(date).toHaveText('November 2026');
  await expect(date.locator('..')).toHaveCSS('position', 'static');
  await expect(date).toBeInViewport();
});
