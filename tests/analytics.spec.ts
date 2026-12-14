import { expect, test } from '@playwright/test';

test('loads analytics only in an enabled production export', async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route('https://cloud.umami.is/**', async (route) => {
    requests.push(route.request().url());
    await route.fulfill({
      contentType: 'application/javascript',
      body: '/* Analytics loading fixture: no collection. */',
    });
  });
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: 'Night lighting' })
  ).toBeEnabled();
  const script = page.locator('script#umami-analytics');
  if (process.env.ANALYTICS_EXPECT_ENABLED === 'true') {
    await expect(script).toHaveCount(1);
    await expect(script).toHaveAttribute(
      'data-website-id',
      'bdc89fe3-adf2-48b8-a600-a90af114a350'
    );
    await expect(script).toHaveAttribute('data-domains', 'wentjun.com');
    for (const option of ['exclude-search', 'exclude-hash', 'do-not-track']) {
      await expect(script).toHaveAttribute(`data-${option}`, 'true');
    }
    await expect
      .poll(() => requests)
      .toEqual(['https://cloud.umami.is/script.js']);
  } else {
    await expect(script).toHaveCount(0);
    expect(requests).toEqual([]);
  }
});

test('keeps the portfolio usable when analytics cannot load', async ({
  page,
}) => {
  let attempted = false;
  await page.route('https://cloud.umami.is/**', (route) => {
    attempted = true;
    return route.abort();
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.setFixedTime(new Date('2026-12-14T12:30:00+08:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  if (process.env.ANALYTICS_EXPECT_ENABLED === 'true') {
    await expect.poll(() => attempted).toBe(true);
  }
  const cat = page.getByRole('button', { name: 'Night lighting' });
  await expect(cat).toBeEnabled();
  await cat.press('Enter');
  await expect(page.locator('main')).toHaveAttribute('data-dark', '');
  for (const [name, href, event, destination] of [
    ['Write to me', 'mailto:wentjun289@hotmail.com', 'contact_click', 'email'],
    [
      'Writing',
      'https://www.freecodecamp.org/news/author/wentjun/',
      'profile_click',
      'writing',
    ],
    ['GitHub', 'https://github.com/wentjun', 'profile_click', 'github'],
    [
      'LinkedIn',
      'https://www.linkedin.com/in/wentjun/',
      'profile_click',
      'linkedin',
    ],
  ]) {
    const link = page.getByRole('link', { name: new RegExp(name) });
    await expect(link).toHaveAttribute('href', href);
    await expect(link).toHaveAttribute('data-umami-event', event);
    await expect(link).toHaveAttribute(
      'data-umami-event-destination',
      destination
    );
  }
  await page.getByRole('link', { name: 'Whereabouts' }).click();
  await expect(page.getByRole('link', { name: 'Back to home' })).toBeVisible();
  expect(errors).toEqual([]);
});
