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

// Coordinates are in the 768 × 512 wall, after accounting for each crop.
async function wallPatch(page: Page, patch: [number, number, number, number]) {
  return page.locator('canvas').evaluate((wall: HTMLCanvasElement, rect) => {
    const context = wall.getContext('2d');
    if (!context) throw Error('Missing wall');
    const { data } = context.getImageData(...rect);
    let sum = 0;
    let squares = 0;
    for (let i = 0; i < data.length; i += 4) {
      const luma =
        0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      sum += luma;
      squares += luma * luma;
    }
    const count = data.length / 4;
    const mean = sum / count;
    return { mean, deviation: Math.sqrt(squares / count - mean * mean) };
  }, patch);
}

async function switchAt(page: Page, time: string) {
  const start = new Date(`2026-12-13T${time}+08:00`);
  await page.clock.install({ time: new Date(+start - 1000) });
  await page.clock.pauseAt(start);
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-rendered', '');
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: 'Night lighting' }).click();
}

function cropY(page: Page) {
  return page
    .locator('main')
    .evaluate((node) => parseFloat(node.style.getPropertyValue('--crop-y')));
}

for (const [time, dark] of [
  ['06:42:15', false],
  ['19:02:15', true],
] as const) {
  test(`the clock eases into the ink change at ${time}`, async ({ page }) => {
    const start = new Date(`2026-12-17T${time}+08:00`);
    await page.setViewportSize({ width: 320, height: 480 });
    await page.clock.install({ time: new Date(+start - 1000) });
    await page.clock.pauseAt(start);
    await page.goto('/');
    const room = page.locator('main');
    await expect(room).toHaveAttribute('data-rendered', '');
    const patch: [number, number, number, number] = [320, 206, 260, 170];
    const before = await wallPatch(page, patch);
    const initial = await cropY(page);
    await page.clock.fastForward(15000);
    await page.clock.fastForward(80);
    await expect.poll(() => cropY(page)).not.toBe(initial);
    const early = await wallPatch(page, patch);
    expect(Math.abs(early.mean - before.mean)).toBeLessThan(2);
    await page.clock.fastForward(720);
    await expect.poll(() => cropY(page)).toBeCloseTo(32.5, 3);
    expect((await wallPatch(page, patch)).mean).toBeCloseTo(117, 0);
    await page.clock.fastForward(800);
    await expect
      .poll(() => room.evaluate((el) => el.hasAttribute('data-dark')))
      .toBe(dark);
  });
}

test('a tap during sunset starts from the displayed wall', async ({ page }) => {
  const start = new Date('2026-12-17T19:02:15+08:00');
  await page.clock.install({ time: new Date(+start - 1000) });
  await page.clock.pauseAt(start);
  await page.goto('/');
  await expect(page.locator('main')).toHaveAttribute('data-rendered', '');
  const initial = await cropY(page);
  await page.clock.fastForward(15000);
  await page.clock.fastForward(160);
  // Wait for the worker to display the frame the tap will interrupt.
  await expect.poll(() => cropY(page)).not.toBe(initial);
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toHaveAttribute('aria-pressed', 'true');
  const patch: [number, number, number, number] = [320, 206, 260, 170];
  const first = await cropY(page);
  const before = await wallPatch(page, patch);
  await cat.click();
  await page.clock.fastForward(32);
  await expect.poll(() => cropY(page)).not.toBe(first);
  const after = await wallPatch(page, patch);
  expect(Math.abs(after.mean - before.mean)).toBeLessThan(4);
  await page.clock.fastForward(128);
  await expect
    .poll(async () => (await wallPatch(page, patch)).mean)
    .toBeGreaterThan(before.mean);
  await page.clock.fastForward(1440);
  await expect.poll(() => cropY(page)).toBe(15);
  await expect(cat).toHaveAttribute('aria-pressed', 'false');
});

for (const [time, requested] of [
  ['06:42:15', 'false'],
  ['19:02:15', 'true'],
] as const) {
  test(`the clock catches up with the manual light at ${time} without a jump`, async ({
    page,
  }) => {
    await switchAt(page, time);
    await page.clock.fastForward(1800);
    const initial = requested === 'true' ? 50 : 15;
    await expect.poll(() => cropY(page)).toBe(initial);
    const cat = page.getByRole('button', { name: 'Night lighting' });
    await page.clock.fastForward(13200);
    await page.clock.fastForward(80);
    await expect.poll(() => cropY(page)).not.toBe(initial);
    expect(Math.abs((await cropY(page)) - initial)).toBeLessThan(1);
    await page.clock.fastForward(720);
    await expect
      .poll(async () => Math.abs(32.5 - (await cropY(page))))
      .toBeCloseTo(8.75, 0);
    await expect(cat).toHaveAttribute('aria-pressed', requested);
    await expect(cat).not.toHaveAttribute('data-switch', '');
    await page.clock.fastForward(800);
    await expect
      .poll(async () => Math.abs(32.5 - (await cropY(page))))
      .toBeLessThan(0.25);
    await expect(cat).toHaveAttribute('aria-pressed', requested);
  });
}

test('a workerless handoff fades over the selected still without going grey', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'OffscreenCanvas', { value: undefined });
  });
  const start = new Date('2026-12-17T19:02:15+08:00');
  await page.clock.install({ time: new Date(+start - 1000) });
  await page.clock.pauseAt(start);
  await page.goto('/');
  const room = page.locator('main');
  await page.getByRole('button', { name: 'Night lighting' }).click();
  await page.clock.fastForward(1800);
  await page.clock.fastForward(13200);
  await page.clock.fastForward(800);
  await expect(room).toHaveCSS('--still', /\/0\.webp/);
  await expect(room).toHaveCSS('--still-opacity', '1');
  await expect(room).toHaveCSS('--next-still', /1143\.webp/);
  await expect(room).toHaveCSS('--next-opacity', '0.5');
  await page.clock.fastForward(800);
  await expect(room).toHaveCSS('--still', /1143\.webp/);
  await expect(room).toHaveCSS('--next-still', '');
});

test('workerless sunset fades the two twilight stills through neutral', async ({
  page,
}) => {
  const start = new Date('2026-12-17T19:02:15+08:00');
  await page.addInitScript(() => {
    Object.defineProperty(window, 'OffscreenCanvas', { value: undefined });
  });
  await page.clock.install({ time: new Date(+start - 1000) });
  await page.clock.pauseAt(start);
  await page.goto('/');
  const room = page.locator('main');
  await expect(
    page.getByRole('button', { name: 'Night lighting' })
  ).toBeEnabled();
  const opacity = () =>
    room.evaluate((el) => Number(el.style.getPropertyValue('--still-opacity')));
  await page.clock.fastForward(15000);
  await page.clock.fastForward(80);
  await expect(room).toHaveCSS('--still', /1142\.webp/);
  expect(await opacity()).toBeCloseTo(0.9, 1);
  await page.clock.fastForward(720);
  expect(await opacity()).toBeCloseTo(0, 2);
  await page.clock.fastForward(800);
  await expect(room).toHaveCSS('--still', /1143\.webp/);
  expect(await opacity()).toBe(1);
});

test('the light responds early and settles after 1.6 seconds', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await switchAt(page, '12:30:00');
  // The full day-to-night crop runs from 15% to 50%.
  await page.clock.fastForward(160);
  await expect.poll(() => cropY(page)).toBeCloseTo(18.815, 2);
  await page.clock.fastForward(320);
  await expect(
    page.getByRole('button', { name: 'Night lighting' })
  ).toHaveAttribute('data-switch', '');
  await page.clock.fastForward(960);
  await expect.poll(() => cropY(page)).toBeCloseTo(49.335, 2);
  await page.clock.fastForward(160);
  await expect.poll(() => cropY(page)).toBe(50);
});

// Follow the lifted perch in wall coordinates. At the midpoint the top
// of the cat is near y=149 on the phone and y=127 on the desktop.
for (const { width, height, patch, minimum, besideBio, contact } of [
  {
    width: 430,
    height: 775,
    patch: [534, 120, 59, 33],
    minimum: 10,
    besideBio: [536, 247, 93, 59],
    contact: [556, 469, 52, 6],
  },
  {
    width: 1440,
    height: 900,
    patch: [414, 100, 48, 26],
    minimum: 5,
    besideBio: [506, 268, 253, 48],
    contact: [652, 445, 44, 6],
  },
] as const) {
  test(`the blink preserves shadows above the cat and beside the bio on a ${width}px screen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await switchAt(page, '12:30:00');
    // With the earlier start, the 50% blend falls just before 645 ms.
    await page.clock.fastForward(645);
    await expect.poll(() => cropY(page)).toBeCloseTo(32.5, 2);
    expect((await wallPatch(page, [...patch])).deviation).toBeGreaterThan(
      minimum
    );
    expect((await wallPatch(page, [...besideBio])).deviation).toBeGreaterThan(
      3
    );
    // The link needs a stable midtone even when the rest of the wall
    // beside the words still has strong light and shade.
    const link = await wallPatch(page, [...contact]);
    expect(link.mean).toBeCloseTo(117, 0);
    expect(link.deviation).toBeLessThan(1);
  });
}

test('a first tap takes priority over offscreen twilight frames', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const noon = new Date('2026-12-13T12:30:00+08:00');
  await page.clock.install({ time: new Date(+noon - 1000) });
  await page.clock.pauseAt(noon);
  await page.addInitScript(() => {
    // Hold each masked frame until released. An unnecessary second sample
    // would stall the tap, and presenting a sample would flash the wall.
    Worker.prototype.postMessage = new Proxy(Worker.prototype.postMessage, {
      apply(send, worker, args) {
        if (!args[0]?.transition?.text)
          return Reflect.apply(send, worker, args);
        const room = document.querySelector('main');
        if (!room) throw Error('Missing room');
        room.dataset.preparing = '';
        window.addEventListener(
          'release-sample',
          () => Reflect.apply(send, worker, args),
          { once: true }
        );
        new MutationObserver(() => {
          if (parseFloat(room.style.getPropertyValue('--crop-y')) > 20)
            room.dataset.flashed = '';
        }).observe(room, { attributeFilter: ['style'] });
      },
    });
  });
  await page.goto('/');
  const room = page.locator('main');
  await expect(room).toHaveAttribute('data-preparing', '');
  await expect(room).toHaveCSS('--crop-y', '15%');
  await page.getByRole('button', { name: 'Night lighting' }).click();
  await page.clock.fastForward(200);
  await page.evaluate(() => window.dispatchEvent(new Event('release-sample')));
  await expect(room).not.toHaveCSS('--crop-y', '15%');
  await expect(room).toHaveAttribute('data-rendered', '');
  await expect(room).not.toHaveAttribute('data-flashed', '');
});

test('a sunset tap eases the enlarged-text shade through the ink change', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const start = new Date('2026-12-17T19:02:30+08:00');
  await page.clock.install({ time: new Date(+start - 1000) });
  await page.clock.pauseAt(start);
  await page.goto('/');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  const wall = page.locator('main[data-rendered] canvas');
  await expect(wall).toHaveCSS('filter', 'brightness(0.74)');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  const brightness = () =>
    wall.evaluate((el) =>
      Number(getComputedStyle(el).filter.match(/[\d.]+/)?.[0] ?? 1)
    );
  await cat.click();
  await expect(cat).toHaveAttribute('aria-pressed', 'false');
  await page.clock.fastForward(16);
  await expect.poll(brightness).toBeGreaterThan(0.74);
  expect(await brightness()).toBeLessThan(0.77);
  await page.clock.fastForward(84);
  await expect.poll(brightness).toBeGreaterThan(0.8);
  expect(await brightness()).toBeLessThan(0.95);
  await page.clock.fastForward(124);
  await expect(page.locator('main')).not.toHaveAttribute('data-dark', '');
  await page.clock.fastForward(1376);
  await expect.poll(() => cropY(page)).toBe(15);
  await cat.click();
  await page.clock.fastForward(1500);
  await expect.poll(brightness).toBeLessThan(0.95);
  expect(await brightness()).toBeGreaterThan(0.77);
  await page.clock.fastForward(100);
  await expect(wall).toHaveCSS('filter', 'brightness(0.74)');
});

test('a tap just before dawn avoids a flash above the name', async ({
  page,
}) => {
  await page.setViewportSize({ width: 430, height: 775 });
  await switchAt(page, '06:42:23');
  const strip: [number, number, number, number] = [348, 142, 284, 26];
  const before = await wallPatch(page, strip);
  await page.clock.fastForward(16);
  await expect(page.locator('main')).not.toHaveAttribute('data-dark', '');
  const after = await wallPatch(page, strip);
  expect(after.mean - before.mean).toBeLessThan(30);
});

test('the foliage stays continuous through the ink switch and a reversed tap', async ({
  page,
}) => {
  const noon = new Date('2026-12-13T12:30:00+08:00');
  await page.clock.install({ time: noon });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const room = page.locator('main');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(room).toHaveAttribute('data-rendered', '');
  await page.clock.pauseAt(new Date(+noon + 5000));

  // Sample a dense branch in wall coordinates. Wait for the worker to
  // present each pose before comparing the two sides of the switch.
  const foliage = () =>
    page.locator('canvas').evaluate((wall: HTMLCanvasElement) => {
      const context = wall.getContext('2d');
      if (!context) throw Error('Missing wall');
      const { data } = context.getImageData(570, 128, 48, 20);
      let total = 0;
      for (let i = 1; i < data.length; i += 4) total += data[i];
      return total / (data.length / 4);
    });
  await cat.click();
  await page.clock.runFor(400);
  await page.setViewportSize({ width: 430, height: 932 });
  await page.clock.runFor(224);
  await expect.poll(() => cropY(page)).toBeGreaterThan(31);
  await expect(room).not.toHaveAttribute('data-dark', '');
  const day = await foliage();
  await page.clock.runFor(48);
  await expect(room).toHaveAttribute('data-dark', '');
  const night = await foliage();
  expect(Math.abs(day - night)).toBeLessThan(15);
  await cat.click();
  await page.clock.runFor(1000);
  await expect.poll(() => cropY(page)).toBe(15);
  await expect(room).not.toHaveAttribute('data-dark', '');
  await expect(cat).toHaveAttribute('aria-pressed', 'false');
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
