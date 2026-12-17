import { expect, test } from '@playwright/test';
import { pressTab } from './keyboard';

test.describe('static homepage', () => {
  test.use({ javaScriptEnabled: false });

  test('the bio, skip link and destinations work before any scripts run', async ({
    page,
  }) => {
    const still = page.waitForResponse('**/room/stills/750.webp');
    await page.goto('/');
    expect((await still).ok()).toBe(true);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Wen Tjun'
    );
    const bio = page.locator('main p');
    await expect(bio).toHaveCount(2);
    await expect(bio.first()).toContainText('full-stack builder in Singapore');
    await expect(bio.last()).toContainText(
      'AI makes everyday life a little simpler, a little more beautiful.'
    );
    await expect(
      page.getByRole('button', { name: 'Night lighting' })
    ).toBeDisabled();
    const links = page.getByRole('navigation', { name: 'Links and contact' });
    await expect(links.getByRole('link')).toHaveCount(5);
    await expect(
      links.getByRole('link', { name: /Write to me/ })
    ).toHaveAttribute('href', 'mailto:wentjun289@hotmail.com');
    await pressTab(page);
    await expect(
      page.getByRole('link', { name: 'Skip to links' })
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(links).toBeFocused();
    await links.getByRole('link', { name: 'Whereabouts' }).click();
    await expect(
      page.getByRole('link', { name: 'Back to home' })
    ).toHaveAttribute('href', '/');
  });
});

test('the still follows the lighting switch when canvas rendering is unavailable', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date('2026-12-14T12:30:00+08:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    Object.defineProperty(window, 'OffscreenCanvas', { value: undefined });
  });
  await page.goto('/');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  const room = page.locator('main');
  const wall = () =>
    room.evaluate((el) => getComputedStyle(el, '::before').backgroundImage);
  await expect(page.locator('canvas')).toBeHidden();
  expect(await wall()).toContain('/room/stills/750.webp');
  await cat.click();
  await expect(cat).toHaveAttribute('aria-pressed', 'true');
  await expect(room).toHaveAttribute('data-dark', '');
  expect(await wall()).toContain('/room/stills/0.webp');
  await cat.click();
  await expect(cat).toHaveAttribute('aria-pressed', 'false');
  await expect(room).not.toHaveAttribute('data-dark', '');
  expect(await wall()).toContain('/room/stills/750.webp');
});

test('short phones shade both wall layers only during twilight', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Keep the bio below the bright window to isolate the compact shade.
  await page.setViewportSize({ width: 320, height: 568 });
  const brightness = () =>
    page.locator('main').evaluate((room) => {
      const canvas = room.querySelector('canvas');
      if (!canvas) throw new Error('Missing room canvas');
      return [
        getComputedStyle(room, '::before').filter,
        getComputedStyle(canvas).filter,
      ];
    });
  for (const [time, expected] of [
    ['06:20', 'brightness(0.87)'],
    ['06:42', 'brightness(1)'],
    ['12:30', 'none'],
    ['19:03', 'brightness(1)'],
    ['19:10', 'brightness(0.87)'],
  ]) {
    await page.clock.setFixedTime(new Date(`2026-12-17T${time}:00+08:00`));
    await page.goto('/');
    await expect(page.locator('main')).toHaveAttribute('data-rendered', '');
    expect(await brightness()).toEqual([expected, expected]);
  }
  // At 19:10 the shorter screen also needs the stronger reflow shade.
  await page.setViewportSize({ width: 320, height: 480 });
  await expect
    .poll(brightness)
    .toEqual(['brightness(0.74)', 'brightness(0.74)']);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(brightness).toEqual(['brightness(1)', 'brightness(1)']);
});

test('twilight shade follows the text when it reflows up the wall', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date('2026-12-17T19:03:00+08:00'));
  await page.goto('/');
  const wall = page.locator('main canvas');
  await expect(wall).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect(wall).toHaveCSS('filter', 'brightness(1)');
  const enlarged = await page.addStyleTag({
    content: 'html { font-size: 200% }',
  });
  await expect(wall).toHaveCSS('filter', 'brightness(0.74)');
  await enlarged.evaluate((el) => el.parentNode?.removeChild(el));
  await expect(wall).toHaveCSS('filter', 'brightness(1)');
});

test('a line break adds shade immediately and eases its release', async ({
  page,
}) => {
  // At a 19px root size the closing paragraph gains a fourth line at 392px.
  const widthBeforeWrap = 393;
  const height = 610;
  await page.setViewportSize({ width: widthBeforeWrap, height });
  await page.clock.setFixedTime(new Date('2026-12-17T19:03:00+08:00'));
  await page.goto('/');
  await page.addStyleTag({ content: 'html { font-size: 19px }' });
  await page.evaluate(() => document.fonts.ready);
  const wall = page.locator('main[data-rendered] canvas');
  await expect(wall).toHaveCSS('filter', 'brightness(1)');
  const resize = async (width: number) => {
    await page.setViewportSize({ width, height });
    return wall.evaluate(
      (el) =>
        new Promise<string>((resolve) => {
          requestAnimationFrame(() =>
            requestAnimationFrame(() => resolve(getComputedStyle(el).filter))
          );
        })
    );
  };
  expect(await resize(widthBeforeWrap - 1)).toBe('brightness(0.74)');
  await wall.evaluate((el) => {
    const sample = () => {
      const filter = getComputedStyle(el).filter;
      if (filter === 'brightness(1)') return;
      if (filter !== 'brightness(0.74)') el.setAttribute('data-fading', '');
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await resize(widthBeforeWrap);
  await expect(wall).toHaveCSS('filter', 'brightness(1)');
  await expect(wall).toHaveAttribute('data-fading', '');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await resize(widthBeforeWrap - 1)).toBe('brightness(0.74)');
  expect(await resize(widthBeforeWrap)).toBe('brightness(1)');
});

test('crossing 700px eases the shade unless motion is reduced', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.clock.setFixedTime(new Date('2026-12-17T06:20:00+08:00'));
  await page.goto('/');
  const room = page.locator('main');
  const wall = room.locator('canvas');
  await expect(wall).toHaveCSS('filter', 'brightness(0.87)');
  // Sample the effective filter because engines expose transitions of
  // registered custom properties differently through getAnimations().
  await wall.evaluate((el) => {
    const sample = () => {
      const filter = getComputedStyle(el).filter;
      if (filter === 'brightness(1)') return;
      if (filter !== 'brightness(0.87)') el.setAttribute('data-fading', '');
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await page.setViewportSize({ width: 390, height: 701 });
  await expect(wall).toHaveCSS('filter', 'brightness(1)');
  await expect(wall).toHaveAttribute('data-fading', '');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(wall).toHaveCSS('transition-duration', '0s');
  await page.setViewportSize({ width: 390, height: 700 });
  await expect(wall).toHaveCSS('filter', 'brightness(0.87)');
});

test('changing the light preserves the name, both paragraphs and all five targets', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2026-12-14T12:30:00+08:00'));
  await page.goto('/');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  await page.evaluate(() => document.fonts.ready);
  const layout = () =>
    page.locator('h1, main button, main p, nav a').evaluateAll((nodes) =>
      nodes.map((node) => {
        const { x, y, width, height, right, bottom } =
          node.getBoundingClientRect();
        return { x, y, width, height, right, bottom };
      })
    );
  for (const [width, height] of [
    [320, 480],
    [390, 844],
    [480, 320],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    const before = await layout();
    expect(before).toHaveLength(9);
    const night = await cat.getAttribute('aria-pressed');
    await cat.click();
    await expect(cat).toHaveAttribute('aria-pressed', String(night !== 'true'));
    await expect(page.locator('main')).toHaveAttribute('data-rendered', '');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      night === 'true' ? '#cedbd8' : '#121e2e'
    );
    expect(await layout(), `${width} × ${height}`).toEqual(before);
    for (const link of before.slice(4)) {
      expect(link.height).toBeGreaterThanOrEqual(44);
      expect(link.width).toBeGreaterThanOrEqual(44);
      expect(link.x).toBeGreaterThanOrEqual(0);
      expect(link.y).toBeGreaterThanOrEqual(0);
      expect(link.right).toBeLessThanOrEqual(width);
      expect(link.bottom).toBeLessThanOrEqual(height);
    }
  }
});
