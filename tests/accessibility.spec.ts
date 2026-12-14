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
    'Writing',
    'GitHub',
    'LinkedIn',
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
