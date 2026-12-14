import { expect, test } from '@playwright/test';

// Opt in when running against a local Next dev server. The default target
// is the static export, which must never expose the development controls.
const development = process.env.TEST_ROOM_DEBUG === '1';

test('the normal homepage has no room controls', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: 'Night lighting' })
  ).toBeEnabled();
  await expect(
    page.getByRole('complementary', { name: 'Room controls' })
  ).toHaveCount(0);
});

test('the debug query is restricted to local development builds', async ({
  page,
}) => {
  await page.goto('/?debug=true');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  const panel = page.getByRole('complementary', { name: 'Room controls' });
  if (!development) {
    await expect(panel).toHaveCount(0);
    await expect(page.locator('input[type="range"]')).toHaveCount(0);
    return;
  }
  await expect(panel).toBeVisible();
  const slider = panel.getByRole('slider', { name: 'Singapore time' });
  await slider.fill('750');
  await expect(page.locator('main')).not.toHaveAttribute('data-dark', '');
  await slider.fill('0');
  await expect(page.locator('main')).toHaveAttribute('data-dark', '');
  const button = (name: string) =>
    panel.getByRole('button', { name, exact: true });
  await button('Nap').click();
  await expect(cat).toHaveAttribute('data-asleep', '');
  await button('Wake').click();
  await expect(cat).not.toHaveAttribute('data-asleep', '');
  await button('Pet').click();
  await expect(cat).toHaveAttribute('data-pet', '');
  const before = await cat.boundingBox();
  await button('Close-up').click();
  await expect
    .poll(async () => (await cat.boundingBox())?.width)
    .toBeGreaterThan(before?.width ?? 0);
  const edge = panel.getByRole('checkbox', { name: 'Edge light' });
  await edge.uncheck();
  await button('Collapse controls').click();
  await expect(cat.locator('[data-head]')).toHaveCSS('filter', 'none');
  await button('Room controls').click();
  await button('Reset').click();
  await expect(edge).toBeChecked();
  await expect(cat.locator('[data-head]')).not.toHaveCSS('filter', 'none');
  await expect(button('Close-up')).toHaveAttribute('aria-pressed', 'false');
  await expect(panel.getByText('Live', { exact: true })).toBeVisible();
  await expect(cat).not.toHaveAttribute('data-pet', '');
});

test('touch feedback comparison is local to the panel and resets', async ({
  page,
}) => {
  await page.goto('/?debug=true');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  const choices = page.getByRole('combobox', { name: 'Touch response' });
  if (!development) {
    await expect(choices).toHaveCount(0);
    return;
  }
  await expect(choices).toHaveValue('eyes', { timeout: 1500 });
  const panel = page.getByRole('complementary', { name: 'Room controls' });
  await panel.getByRole('button', { name: 'Pet', exact: true }).click();
  await page.waitForTimeout(780);
  expect(await cat.getAttribute('data-blink')).toBe('');
  await panel.getByRole('button', { name: 'Reset' }).click();
  await expect(choices).toHaveValue('eyes');
  await choices.selectOption('tail');
  const tail = cat.locator('[data-tail]');
  const shape = () =>
    tail.evaluate((el) => getComputedStyle(el).getPropertyValue('d'));
  const original = await shape();
  await panel.getByRole('button', { name: 'Pet', exact: true }).click();
  await expect
    .poll(shape, { timeout: 1600, intervals: [80] })
    .not.toBe(original);
  await expect.poll(shape).toBe(original);
});
