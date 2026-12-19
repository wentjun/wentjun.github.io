import { expect, type Page, test } from '@playwright/test';

const cat = (page: Page) => page.locator('[data-keeper]');

test.describe('touch return to Singapore', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 700 } });

  test('a tap leaves no hover underline on the return label', async ({
    page,
  }) => {
    await page.goto('/whereabouts');
    await page.locator('[data-stop="milan-2026-11"]').tap();
    await page.getByRole('button', { name: 'Back to Singapore' }).tap();
    await expect(page.locator('[data-stop="singapore"]')).toBeFocused();
    await expect(page.locator('footer button > span')).toHaveCSS(
      'text-decoration-line',
      'none'
    );
  });

  test('a tap during scrolling can return even without a synthesized click', async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto('/whereabouts');
    const button = page.locator('footer button');
    await expect(button).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    const list = page.getByRole('main');
    await list.evaluate((el) => {
      el.scrollTop = 600;
    });
    await expect(page.locator('[data-atlas]')).toHaveAttribute(
      'data-pace',
      /slow|fast/
    );
    await page.clock.runFor(32);
    await button.evaluate((el) => {
      const { x, y } = el.getBoundingClientRect();
      const point = { clientX: x + 20, clientY: y + 30 };
      function touch(type: string) {
        const event = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperties(event, {
          touches: { value: type === 'touchend' ? [] : [point] },
          changedTouches: { value: [point] },
        });
        return el.dispatchEvent(event);
      }
      touch('touchstart');
      touch('touchmove');
      touch('touchend');
      if (document.querySelector('main')?.scrollTop === 0)
        throw new Error('Dragging on the return button activated it');
      touch('touchstart');
      if (touch('touchend')) throw new Error('Duplicate click still possible');
    });
    await page.clock.runFor(1000);
    await expect(page.locator('[data-stop="singapore"]')).toBeFocused();
    await expect(list).toHaveJSProperty('scrollTop', 0);
    await expect(page.locator('[data-selected-pin]')).toHaveAttribute(
      'data-place',
      'singapore'
    );
  });
});

async function travel(page: Page) {
  await page
    .locator('[data-stop="paris-2017-07"]')
    .evaluate((el: HTMLButtonElement) => el.click());
  await expect(cat(page)).toHaveAttribute('data-curious', '');
}
test('Curl stays on the wordmark, follows the pointer and waits for home before a slow blink', async ({
  page,
}) => {
  await page.goto('/whereabouts');
  await expect(cat(page)).toHaveAttribute('data-asleep', '');
  await page.evaluate(() => document.fonts.ready);
  const start = await cat(page).boundingBox();
  await travel(page);
  const pin = page.locator('[data-selected-pin]');
  await expect(pin).toHaveAttribute('data-place', 'paris-2017-07');
  await page.mouse.move(1100, 640);
  await expect
    .poll(() =>
      cat(page).evaluate((el) =>
        parseFloat(el.style.getPropertyValue('--look-x'))
      )
    )
    .toBeGreaterThan(3);
  expect(await cat(page).boundingBox()).toEqual(start);
  await page.getByRole('button', { name: 'Back to Singapore' }).click();
  await expect(page.locator('[data-moving]')).toHaveAttribute(
    'data-moving',
    'true'
  );
  await expect(cat(page)).not.toHaveAttribute('data-slow', '');
  await expect(cat(page)).toHaveAttribute('data-slow', '');
  await expect(page.locator('[data-moving]')).toHaveAttribute(
    'data-moving',
    'false'
  );
  await expect(pin).toHaveAttribute('data-place', 'singapore');
  expect(await cat(page).boundingBox()).toEqual(start);
  await expect(cat(page)).toHaveAttribute('data-asleep', '');
});

for (const interrupt of ['departure', 'reduce', 'resize']) {
  test(`a return interrupted by ${interrupt} cannot leave stale pins or late blinks`, async ({
    page,
  }) => {
    await page.goto('/whereabouts');
    await travel(page);
    await page.getByRole('button', { name: 'Back to Singapore' }).click();
    const moving = page.locator('[data-moving]');
    await expect(moving).toHaveAttribute('data-moving', 'true');
    const blinks = await cat(page).evaluateHandle((el) => {
      const starts: string[] = [];
      new MutationObserver(() => starts.push('blink')).observe(el, {
        attributes: true,
        attributeFilter: ['data-slow'],
      });
      return starts;
    });
    if (interrupt === 'reduce')
      await page.emulateMedia({ reducedMotion: 'reduce' });
    if (interrupt === 'resize')
      await page.setViewportSize({ width: 390, height: 844 });
    if (interrupt === 'departure') await travel(page);
    await expect(moving).toHaveAttribute('data-moving', 'false');
    await page.waitForTimeout(900);
    await expect(page.locator('[data-selected-pin]')).toHaveAttribute(
      'data-place',
      interrupt === 'departure' ? 'paris-2017-07' : 'singapore'
    );
    if (interrupt === 'resize')
      expect(await blinks.jsonValue()).toHaveLength(2);
    else expect(await blinks.jsonValue()).toEqual([]);
    if (interrupt === 'reduce')
      expect(
        await cat(page).evaluate(
          (el) => el.getAnimations({ subtree: true }).length
        )
      ).toBe(0);
  });
}

test('forced colors keep the named return control and reduced motion keeps Curl still', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/whereabouts');
  await page.locator('[data-stop="paris-2017-07"]').click();
  await page.mouse.move(540, 150);
  expect(
    await cat(page).evaluate((el) => el.getAnimations({ subtree: true }).length)
  ).toBe(0);
  await page.emulateMedia({ forcedColors: 'active' });
  const back = page.getByRole('button', { name: 'Back to Singapore' });
  await expect(back).toBeVisible();
  await back.press('Enter');
  await expect(page.locator('[data-stop="singapore"]')).toBeFocused();
});

test('reversing a fast scroll during the 86ms hold completes the return', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/whereabouts');
  const home = page.locator('[data-stop="singapore"]');
  await expect(home).toBeVisible();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const list = page.getByRole('main');
  await list.evaluate((el) => {
    el.scrollTop = 600;
  });
  await expect(home).toHaveAttribute('aria-pressed', 'false');
  await page.clock.runFor(60);
  await expect(page.locator('[data-selected-pin]')).toHaveAttribute(
    'data-place',
    'singapore'
  );
  await list.evaluate((el) => {
    el.scrollTop = 0;
  });
  await expect(home).toHaveAttribute('aria-pressed', 'true');
  await expect(cat(page)).toHaveAttribute('data-slow', '', { timeout: 1000 });
  await page.clock.runFor(1500);
  await expect(cat(page)).toHaveAttribute('data-asleep', '');
  await expect(page.locator('[data-selected-pin]')).toHaveAttribute(
    'data-place',
    'singapore'
  );
});
