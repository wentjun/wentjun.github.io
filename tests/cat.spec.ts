import { expect, type Page, test } from '@playwright/test';
import { pressTab } from './keyboard';

async function visit(page: Page, hour = '18:30') {
  await page.clock.setFixedTime(new Date(`2026-12-13T${hour}:00+08:00`));
  await page.goto('/');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  await expect(page.locator('main')).toHaveAttribute('data-rendered', '');
  return cat;
}

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

test('a stroke leans into the hand, repeated strokes get a rest, and a click still changes the light', async ({
  page,
}) => {
  const cat = await visit(page);
  const box = await cat.boundingBox();
  if (!box) throw Error('Cat missing');
  const stroke = async () => {
    for (let i = 0; i <= 10; i++) {
      await page.mouse.move(
        box.x + box.width * (0.11 + 0.04 * i),
        box.y + box.height * 0.2
      );
      await page.waitForTimeout(30);
    }
  };
  for (let i = 0; i < 2; i++) {
    await stroke();
    await expect(cat).toHaveAttribute('data-pet', '', { timeout: 500 });
    await expect(cat).toHaveAttribute('data-blink', '');
    await page.waitForTimeout(1500);
  }
  await stroke();
  await expect(cat).not.toHaveAttribute('data-pet', '');
  await expect(cat).toHaveAttribute('aria-pressed', 'false');
  await cat.click();
  await expect(cat).toHaveAttribute('aria-pressed', 'true');
});

test('a sleeping cat can stay asleep across a hidden tab and wake gradually on activity', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-13T00:00:00+08:00') });
  await page.addInitScript(() => {
    Math.random = () => 0.8;
  });
  await page.goto('/');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  await page.clock.runFor(21000);
  await expect(cat).toHaveAttribute('data-asleep', '');
  await setHidden(page, true);
  await setHidden(page, false);
  await page.clock.runFor(1100);
  expect(await cat.getAttribute('data-asleep')).toBe('');
  await page.mouse.move(110, 120);
  await page.clock.runFor(50);
  expect(await cat.getAttribute('data-asleep')).toBeNull();
  expect(await cat.getAttribute('data-rising')).toBe('');
});

test('the lid meets the eye during the lighting change and pupils dilate towards night', async ({
  page,
}) => {
  const cat = await visit(page);
  const pupil = cat.locator('ellipse').first();
  const radius = () =>
    pupil.evaluate((el) => Number.parseFloat(getComputedStyle(el).rx));
  const day = await radius();
  const frames = await cat.evaluate(async (el) => {
    const iris = el.querySelector('circle')?.parentElement;
    const lid = iris?.nextElementSibling;
    if (!iris || !lid) throw Error('Eye missing');
    const samples: number[][] = [];
    const start = performance.now();
    if (!(el instanceof HTMLButtonElement)) throw Error('Missing button');
    el.click();
    while (performance.now() - start < 1750) {
      await new Promise(requestAnimationFrame);
      samples.push([
        new DOMMatrix(getComputedStyle(iris).transform).d,
        Number(getComputedStyle(lid).opacity),
      ]);
    }
    return samples;
  });
  expect(frames.some(([eye, lid]) => eye < 0.04 && lid > 0.85)).toBe(true);
  expect(
    frames.filter(
      ([eye, lid]) => (eye > 0.34 && lid > 0.5) || (eye < 0.025 && lid < 0.15)
    )
  ).toEqual([]);
  expect(day).toBeLessThan(3);
  expect(await radius()).toBeGreaterThan(4.7);
});

test('the canopy shades the cat and reduced motion keeps lighting operable without gestures', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const cat = await visit(page);
  const gradient = cat.locator('linearGradient stop');
  const colors = () =>
    gradient.evaluateAll((stops) =>
      stops.map((stop) => getComputedStyle(stop).stopColor)
    );
  const day = await colors();
  expect(new Set(day).size).toBeGreaterThan(1);
  await cat.press('Enter');
  await expect(page.locator('main')).toHaveAttribute('data-dark', '');
  expect(await colors()).not.toEqual(day);
  expect(
    await cat.evaluate((el) => el.getAnimations({ subtree: true }).length)
  ).toBe(0);
  await expect(cat).not.toHaveAttribute('data-blink', '');
});

test('an idle tail flick settles at its original perch before the daytime nap', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-13T12:30:00+08:00') });
  await page.addInitScript(() => {
    Math.random = () => 0.4;
  });
  await page.goto('/');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  const tail = cat.locator('[data-tail]');
  const original = await tail.getAttribute('d');
  expect(original).toBeTruthy();
  await page.clock.runFor(7100);
  expect(await tail.getAttribute('d')).not.toBe(original);
  await page.clock.runFor(1200);
  expect(await tail.getAttribute('d')).toBe(original);
  await page.clock.runFor(40000);
  await expect(cat).toHaveAttribute('data-asleep', '');
});

test('a touch stroke consumes its synthetic click but the next tap still works', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const cat = await visit(page);
  const box = await cat.boundingBox();
  if (!box) throw Error('Cat missing');
  const pointer = (type: string, x: number) =>
    cat.dispatchEvent(type, {
      pointerId: 7,
      pointerType: 'touch',
      isPrimary: true,
      button: 0,
      clientX: box.x + box.width * x,
      clientY: box.y + box.height * 0.22,
    });
  await pointer('pointerdown', 0.1);
  for (let i = 1; i <= 8; i++) {
    await page.waitForTimeout(30);
    await pointer('pointermove', 0.1 + i * 0.05);
  }
  await pointer('pointerup', 0.5);
  await cat.dispatchEvent('click', { detail: 1 });
  await expect(cat).toHaveAttribute('data-pet', '');
  await expect(cat).toHaveAttribute('aria-pressed', 'false');
  await pointer('pointerdown', 0.3);
  await pointer('pointerup', 0.3);
  await cat.dispatchEvent('click', { detail: 1 });
  await expect(cat).toHaveAttribute('aria-pressed', 'true');
});

for (const { hour, night } of [
  { hour: '12:30', night: false },
  { hour: '22:30', night: true },
]) {
  test(`lighting override at ${hour} expires after a hidden tab misses a full cycle`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install({ time: new Date(`2026-12-13T${hour}:00+08:00`) });
    await page.goto('/');
    const room = page.locator('main');
    const cat = page.getByRole('button', { name: 'Night lighting' });
    const checkLight = async (dark: boolean) => {
      await expect(cat).toHaveAttribute('aria-pressed', String(dark));
      await expect
        .poll(() => room.getAttribute('data-dark'))
        .toBe(dark ? '' : null);
    };
    await expect(room).toHaveAttribute('data-rendered', '');
    await checkLight(night);
    await cat.click();
    await checkLight(!night);

    // The same Singapore night continues across midnight.
    await setHidden(page, true);
    await page.clock.fastForward('03:00:00');
    await setHidden(page, false);
    await checkLight(!night);

    await setHidden(page, true);
    await page.clock.fastForward('21:00:00');
    await setHidden(page, false);
    await checkLight(night);
  });
}

test('a clock tick expires a lighting override after the device sleeps', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-12-13T12:30:00+08:00') });
  await page.goto('/');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await cat.click();
  await expect(cat).toHaveAttribute('aria-pressed', 'true');
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  await expect(cat).toHaveAttribute('aria-pressed', 'false');
});

test('the chosen light follows the atlas and both return paths without extra history entries', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const cat = await visit(page, '12:30');
  const length = await page.evaluate(() => history.length);
  await cat.click();
  await expect(page.locator('main')).toHaveAttribute('data-dark', '');
  expect(await page.evaluate(() => history.length)).toBe(length);
  const away = async () => {
    await page.getByRole('link', { name: 'Whereabouts' }).click();
    await expect(
      page.getByRole('link', { name: 'Back to home' })
    ).toBeVisible();
  };
  await away();
  const atlas = page.locator('[data-atlas]');
  await expect(atlas).toHaveAttribute('data-dark', '');
  await page.reload();
  await expect(atlas).toHaveAttribute('data-dark', '');
  await page.goBack();
  await expect(cat).toBeEnabled();
  expect(await cat.getAttribute('aria-pressed')).toBe('true');
  await expect(page.locator('main')).toHaveAttribute('data-dark', '');
  await away();
  await page.getByRole('link', { name: 'Back to home' }).click();
  await expect(cat).toBeEnabled();
  expect(await cat.getAttribute('aria-pressed')).toBe('true');
});

test('the cat perches on the last letter without covering its arch', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [390, 844],
    [480, 320],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    const offset = await page.locator('h1').evaluate((heading) => {
      const lines = heading.getClientRects();
      const last = lines[lines.length - 1];
      const cat = document
        .querySelector('main button')
        ?.getBoundingClientRect();
      if (!cat) throw new Error('Cat missing');
      return (cat.top - last.top) / cat.height;
    });
    // The approved perch starts about a quarter of a cat height into the
    // line box. A centered button baseline drops it another half height.
    expect(offset, `${width}px`).toBeGreaterThan(0.15);
    expect(offset, `${width}px`).toBeLessThan(0.4);
  }
});

test('keyboard focus frames the cat separately from the lettering', async ({
  page,
}) => {
  const cat = await visit(page);
  await pressTab(page);
  await pressTab(page);
  await expect(cat).toBeFocused();
  const ring = await cat.evaluate((el) => {
    const css = getComputedStyle(el, '::after');
    return { width: parseFloat(css.borderTopWidth), top: parseFloat(css.top) };
  });
  expect(ring.width).toBeGreaterThanOrEqual(2);
  expect(ring.top).toBeLessThan(-5);
});

test('a touch pet holds the blink after lift, with a one second ceiling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date('2026-12-13T12:30:00+08:00') });
  await page.goto('/');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  await page.clock.pauseAt(new Date('2026-12-13T12:30:02+08:00'));
  const box = await cat.boundingBox();
  if (!box) throw Error('Cat missing');
  const finger = (type: string, x: number) =>
    cat.dispatchEvent(type, {
      pointerId: 8,
      pointerType: 'touch',
      isPrimary: true,
      button: 0,
      clientX: box.x + x * box.width,
      clientY: box.y + box.height * 0.2,
    });
  for (const [hold, release] of [
    [500, 800],
    [900, 1000],
  ]) {
    await finger('pointerdown', 0.1);
    await page.clock.runFor(180);
    await finger('pointermove', 0.45);
    expect(await cat.getAttribute('data-pet')).toBe('');
    await page.clock.runFor(hold);
    await finger('pointerup', 0.45);
    await page.clock.runFor(release - hold - 1);
    expect(await cat.getAttribute('data-blink')).toBe('');
    await page.clock.runFor(2);
    expect(await cat.getAttribute('data-blink')).toBeNull();
    await page.clock.runFor(1000);
  }
});
