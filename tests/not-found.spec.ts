import { expect, test } from '@playwright/test';
import { pressTab } from './keyboard';

const missingPath = '/old/bookmark/missing/';

test.describe('static error page', () => {
  test.use({ javaScriptEnabled: false });

  test('a missing URL returns the exported 404 and a working link home', async ({
    page,
  }) => {
    const response = await page.goto(missingPath);
    expect(response?.status()).toBe(404);
    await expect(page).toHaveTitle('Page not found — Wen Tjun');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex'
    );
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'You found me.'
    );
    await expect(
      page.getByText('I couldn’t find that page, though.')
    ).toBeVisible();
    await expect(page.locator('body')).not.toContainText('404', {
      useInnerText: true,
    });
    await expect(page.getByRole('button')).toBeDisabled();
    await pressTab(page);
    await expect(page.getByRole('link', { name: 'Back home' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Wen Tjun'
    );
  });
});

test('the cat switches the light and the keyboard route home keeps it', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2026-12-16T12:30:00+08:00'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(missingPath);
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  await expect(page.locator('main h1, main p, main a, main button')).toHaveText(
    ['You found me.', 'I couldn’t find that page, though.', 'Back home', '']
  );
  await pressTab(page);
  await expect(page.getByRole('link', { name: 'Back home' })).toBeFocused();
  await pressTab(page);
  await expect(cat).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('main')).toHaveAttribute('data-dark', '');
  await pressTab(page, 'backward');
  await expect(page.getByRole('link', { name: 'Back home' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wen Tjun');
  await expect(cat).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('main')).toHaveAttribute('data-dark', '');
  // A same-URL reload can retain the entry's light. Start a fresh visit.
  await page.goto('/whereabouts');
  await page.goto('/');
  await expect(cat).toBeEnabled();
  await expect(cat).toHaveAttribute('aria-pressed', 'false');
});

test('forced colors show lighting status below the link', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 420 });
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2026-12-16T12:30:00+08:00'));
  await page.goto(missingPath);
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  // A forced-colors backdrop can cover text that's still in the accessibility
  // tree. Check the painted greeting away from the cat, across browser engines.
  await page.evaluate(() => document.fonts.ready);
  const heading = await page.getByRole('heading', { level: 1 }).boundingBox();
  if (!heading) throw new Error('Missing greeting');
  const clip = { ...heading, width: heading.width / 2 };
  const visible = await page.screenshot({ clip });
  const hidden = await page.screenshot({
    clip,
    style: 'h1 { visibility: hidden }',
  });
  expect(visible.equals(hidden)).toBe(false);
  const status = () =>
    page.locator('footer').evaluate((footer) => {
      const group = footer.parentElement;
      if (!group) throw new Error('Missing recovery group');
      const label = getComputedStyle(group, '::after');
      return {
        text: label.content,
        spaceBelow:
          group.getBoundingClientRect().bottom -
          footer.getBoundingClientRect().bottom,
        height: parseFloat(label.lineHeight),
      };
    });
  const before = await status();
  expect(before.text).toContain('Night lighting off');
  expect(before.spaceBelow).toBeGreaterThanOrEqual(before.height);
  await cat.click();
  await expect(cat).toHaveAttribute('aria-pressed', 'true');
  expect((await status()).text).toContain('Night lighting on');
  await page.emulateMedia({ forcedColors: 'none' });
  expect((await status()).text).toBe('none');
  expect((await status()).spaceBelow).toBe(0);
});

test('the cat follows the last word when text spacing wraps the greeting', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(missingPath);
  await page.addStyleTag({
    content:
      '* { letter-spacing: .12em !important; word-spacing: .16em !important; line-height: 1.5 !important }',
  });
  await page.evaluate(() => document.fonts.ready);
  const heading = page.getByRole('heading', { level: 1 });
  const lines = await heading.evaluate((el) =>
    Array.from(el.getClientRects(), ({ left, right, top, bottom }) => ({
      left,
      right,
      top,
      bottom,
    }))
  );
  expect(lines.length).toBeGreaterThan(1);
  const last = lines[lines.length - 1];
  const head = await page.locator('[data-head]').boundingBox();
  if (!head) throw new Error('Missing cat');
  const center = head.x + head.width / 2;
  expect(center).toBeGreaterThan(last.left);
  expect(center).toBeLessThan(last.right);
  expect(head.y + head.height).toBeGreaterThan(last.top);
  expect(head.y + head.height).toBeLessThan(last.bottom);
});
