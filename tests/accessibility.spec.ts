import { expect, test } from '@playwright/test';
import { pressTab } from './keyboard';

test('increased text spacing keeps the name, bio and controls usable on a narrow screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({
    content: `
      p, button, a, span, h1 {
        line-height: 1.5 !important;
        letter-spacing: .12em !important;
        word-spacing: .16em !important;
      }
      p { margin-bottom: 2em !important; }
    `,
  });
  const bounds = await page.evaluate(() => {
    const [heading, first, last, nav] = Array.from(
      document.querySelectorAll('h1, main p, nav'),
      (el) => el.getBoundingClientRect()
    );
    return {
      width: document.documentElement.scrollWidth,
      top: heading.top,
      gaps: [
        first.top - heading.bottom,
        last.top - first.bottom,
        nav.top - last.bottom,
      ],
    };
  });
  expect(bounds.width).toBe(320);
  expect(bounds.top).toBeGreaterThanOrEqual(0);
  for (const gap of bounds.gaps) expect(gap).toBeGreaterThanOrEqual(0);
  await pressTab(page);
  await expect(
    page.getByRole('link', { name: 'Skip to links' })
  ).toBeInViewport();
  await pressTab(page);
  await expect(cat).toBeFocused();
  await expect(cat).toBeInViewport();
  const pressed = await cat.getAttribute('aria-pressed');
  await page.keyboard.press('Space');
  await expect(cat).toHaveAttribute('aria-pressed', String(pressed !== 'true'));
  for (const name of [
    'LinkedIn',
    'GitHub',
    'Writing',
    'Whereabouts',
    'Write to me by email',
  ]) {
    await pressTab(page);
    const link = page.getByRole('link', { name, exact: true });
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport();
    await expect(link).toHaveCSS('outline-style', 'solid');
  }
});

test('forced colors retain the journal selection dot and keyboard focus', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.goto('/whereabouts');
  const city = page.locator('[data-stop="venice-2026-11"]');
  await city.press('Enter');
  await expect(city).toBeFocused();
  await expect(city).toHaveCSS('outline-style', 'solid');
  await expect(city).toHaveCSS('text-decoration-line', 'underline');
  const dot = await page.locator('[data-current=true] h2').evaluate((el) => {
    const style = getComputedStyle(el, '::before');
    return {
      background: style.backgroundColor,
      width: parseFloat(style.width),
    };
  });
  await expect(page.locator('[data-selected-pin]')).toHaveCSS(
    'background-color',
    dot.background
  );
  expect(dot.background).not.toBe('rgba(0, 0, 0, 0)');
  expect(dot.width).toBeGreaterThan(0);
});

test('increased spacing keeps city and date controls inside the narrow journal', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/whereabouts');
  await page.addStyleTag({
    content: `
    main * { line-height:1.5 !important; letter-spacing:.12em !important; word-spacing:.16em !important; }
    main p { margin-bottom:2em !important; }
  `,
  });
  await page.evaluate(() => document.fonts.ready);
  await page.locator('[data-stop="milan-2026-11"]').press('Enter');
  await page.locator('[data-to="milan-2017-06"]').press('Enter');
  const target = page.locator('[data-stop="milan-2017-06"]');
  await expect(target).toBeFocused();
  await expect(target).toBeInViewport({ ratio: 1 });
  const clipped = await page.locator('main').evaluate((list) => {
    const column = list.getBoundingClientRect();
    return [...list.querySelectorAll('button')]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        return (
          box.left < column.left ||
          box.right > column.right ||
          box.height < 44 ||
          el.scrollWidth > el.clientWidth + 1
        );
      })
      .map((el) => el.textContent);
  });
  expect(clipped).toEqual([]);
});
