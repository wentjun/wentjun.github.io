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
