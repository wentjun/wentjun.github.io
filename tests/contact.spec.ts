import { expect, test } from '@playwright/test';
import { pressTab } from './keyboard';

test.beforeEach(async ({ page }) => {
  // Observe clipboard writes and native navigation without touching either app.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copied = text;
        },
      },
    });
    window.addEventListener('click', (event) => {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest('a[href^="mailto:"]');
      if (!link) return;
      if (!event.defaultPrevented)
        document.body.dataset.handoff = link.getAttribute('href') ?? '';
      event.preventDefault();
    });
  });
});

test.use({ hasTouch: true });

test('Write to me stays readable just before the evening fallback changes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.clock.setFixedTime(new Date('2026-12-17T19:22:29+08:00'));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'OffscreenCanvas', { value: undefined });
  });
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: 'Night lighting' })
  ).toBeEnabled();
  await expect(page.locator('main canvas')).toBeHidden();
  await page.evaluate(() => document.fonts.ready);
  const link = page.getByRole('link', { name: 'Write to me by email' });
  // Sample the actual wall under the link, including the CSS cover crop.
  const ink = await link.evaluate((el) => {
    const color = getComputedStyle(el).color;
    el.style.color = 'transparent';
    return color;
  });
  const wall = await link.screenshot();
  const ratio = await page.evaluate(
    async ({ ink, png }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw Error('Missing canvas context');
      const linear = (byte: number) => {
        const c = byte / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      const luminance = (data: Uint8ClampedArray, i: number) =>
        0.2126 * linear(data[i]) +
        0.7152 * linear(data[i + 1]) +
        0.0722 * linear(data[i + 2]);
      ctx.drawImage(image, 0, 0);
      const { data } = ctx.getImageData(0, 0, image.width, image.height);
      let brightest = 0;
      for (let i = 0; i < data.length; i += 4)
        brightest = Math.max(brightest, luminance(data, i));
      ctx.fillStyle = ink;
      ctx.fillRect(0, 0, 1, 1);
      return (
        (luminance(ctx.getImageData(0, 0, 1, 1).data, 0) + 0.05) /
        (brightest + 0.05)
      );
    },
    { ink, png: wall.toString('base64') }
  );
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});

for (const activation of ['keyboard', 'tap']) {
  test(`Write to me uses native email without copying on ${activation}`, async ({
    page,
  }) => {
    if (activation === 'tap')
      await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/');
    await expect(
      page.getByRole('button', { name: 'Night lighting' })
    ).toBeEnabled();
    const link = page.getByRole('link', { name: 'Write to me by email' });
    await expect(link).toHaveAttribute('data-umami-event', 'contact_click');
    await expect(link).toHaveAttribute('data-umami-event-destination', 'email');
    if (activation === 'keyboard') {
      await page.getByRole('link', { name: 'Whereabouts' }).focus();
      await pressTab(page);
      await expect(link).toBeFocused();
      await page.keyboard.press('Enter');
    } else {
      await link.tap();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(320);
    }
    await expect(page.locator('body')).toHaveAttribute(
      'data-handoff',
      'mailto:wentjun289@hotmail.com'
    );
    expect(await page.locator('body').getAttribute('data-copied')).toBeNull();
    await expect(link).toHaveText('Write to me');
    await expect(link).not.toHaveAccessibleDescription(/cop(y|ies)/i);
  });
}
