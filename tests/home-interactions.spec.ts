import { expect, test } from '@playwright/test';
import { pressTab } from './keyboard';

const time = (clock: string) => new Date(`2026-12-13T${clock}:00+08:00`);

test('both bio paragraphs appear above the footer with room for contact', async ({
  page,
}) => {
  await page.goto('/');
  const paragraphs = page.locator('main p');
  const experience =
    'helping scale one of South Korea’s most popular streaming services.';
  const approach =
    'I’m building towards a world where AI makes everyday life a little simpler, a little more beautiful.';
  await expect(paragraphs).toHaveText([
    `I’m a full-stack builder in Singapore, ${experience}`,
    approach,
  ]);
  await expect(paragraphs.last()).toBeVisible();
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    `I’m Wen Tjun, a full-stack builder in Singapore, ${experience} ${approach}`
  );
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [1440, 900],
    [1920, 560],
    [1920, 320],
    [1280, 375],
    [768, 1024],
    [844, 390],
    [390, 844],
    [320, 480],
    [480, 320],
  ]) {
    await page.setViewportSize({ width, height });
    const bounds = await paragraphs.last().evaluate((el) => ({
      bottom: el.getBoundingClientRect().bottom,
      links: document.getElementById('links')?.getBoundingClientRect().top,
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
    }));
    expect(bounds.width).toBe(width);
    expect(bounds.height).toBe(height);
    expect(bounds.links).toBeGreaterThan(bounds.bottom);
    await expect(
      page.getByRole('link', { name: 'Write to me by email' })
    ).toBeInViewport({ ratio: 1 });
  }
});

test('the introduction sits just above centre with the footer at the bottom', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    const { centre, bottom } = await page.locator('main').evaluate((room) => {
      const name = room.querySelector('h1')?.parentElement;
      const bio = room.querySelector('p + p');
      const nav = room.querySelector('nav');
      if (!name || !bio || !nav) throw Error('Incomplete homepage');
      const { top } = name.getBoundingClientRect();
      const { bottom } = bio.getBoundingClientRect();
      return {
        centre: (top + bottom) / (2 * innerHeight),
        bottom: nav.getBoundingClientRect().bottom,
      };
    });
    expect(centre).toBeGreaterThan(0.45);
    expect(centre).toBeLessThan(0.48);
    expect(bottom).toBeCloseTo(height * 0.95, 1);
  }
});

test('the closing phrase fits together on a third line on phones', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [353, 360, 375, 390, 412, 430]) {
    await page.setViewportSize({ width, height: 844 });
    const lines = await page
      .locator('main p')
      .last()
      .evaluate((p) => {
        const ending = p.lastElementChild;
        if (!ending) throw Error('Missing closing phrase');
        const range = document.createRange();
        range.selectNodeContents(ending);
        const line = parseFloat(getComputedStyle(p).lineHeight);
        return {
          count: Math.round(p.getBoundingClientRect().height / line),
          end: Array.from(range.getClientRects(), (r) =>
            Math.round((r.top - p.getBoundingClientRect().top) / line)
          ),
        };
      });
    expect(lines).toEqual({ count: 3, end: [2] });
  }
});

test('short landscape scales smoothly with the footer in view', async ({
  page,
}) => {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const measure = async (width: number, height: number) => {
    await page.setViewportSize({ width, height });
    return page.locator('h1').evaluate((heading) => ({
      name: parseFloat(getComputedStyle(heading).fontSize),
      overflow: document.documentElement.scrollHeight - window.innerHeight,
    }));
  };
  for (const [width, height, dx, dy] of [
    [480, 352, 0, 1],
    [576, 320, 1, 0],
    [1280, 500, 0, 1],
    [1440, 500, 0, 1],
    [1920, 500, 0, 1],
  ]) {
    const before = await measure(width, height);
    const after = await measure(width + dx, height + dy);
    expect(Math.abs(after.name - before.name)).toBeLessThan(1);
    expect(before.overflow).toBe(0);
    expect(after.overflow).toBe(0);
  }
});

test('the bio scales up to 32px and only desktop reduces the closing paragraph', async ({
  page,
}) => {
  await page.goto('/');
  for (const [width, height, size, ratio] of [
    [1920, 1080, 32, 0.94],
    [1440, 900, 30.56, 0.94],
    [1180, 820, 27.7, 0.94],
    [1024, 768, 25.98, 0.94],
    [820, 1180, 23.74, 1],
    [390, 844, 19.04, 1],
    [480, 353, 18, 1],
  ]) {
    await page.setViewportSize({ width, height });
    const [intro, closing] = await page
      .locator('main p')
      .evaluateAll((ps) =>
        ps.map((p) => parseFloat(getComputedStyle(p).fontSize))
      );
    expect(intro).toBeCloseTo(size, 1);
    expect(closing / intro).toBeCloseTo(ratio, 3);
  }
});

test('golden hour uses a matched still before the first animated frame', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(time('18:30'));
  const stills = new Set<string>();
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/room/stills/')) stills.add(path);
  });
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/turbopack-worker*.js*', async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('button')).toBeEnabled();
    const wall = await page.locator('main').evaluate((el) => {
      const css = getComputedStyle(el, '::before');
      return [css.backgroundImage, css.backgroundPosition];
    });
    expect(wall[0]).toContain('/room/stills/1110.webp');
    expect(wall[1]).toMatch(/^72% 0(px|%)$/);
  } finally {
    release();
  }
  await expect(page.locator('main')).toHaveAttribute('data-rendered', '');
  expect([...stills]).toEqual(['/room/stills/1110.webp']);
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveCSS('object-position', /^72% 0(px|%)$/);
  await page.getByRole('button', { name: 'Night lighting' }).click();
  await expect(page.locator('main')).toHaveAttribute('data-dark', '');
  await expect(canvas).toHaveCSS('object-position', /^72% 0(px|%)$/);
});

test('footer feedback fades together and stays visible at twilight', async ({
  page,
}) => {
  await page.clock.setFixedTime(time('12:30'));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const link = page.getByRole('link', { name: 'Writing' });
  const colors = () =>
    link.evaluate((el) => {
      const style = getComputedStyle(el);
      return { ink: style.color, line: style.textDecorationColor };
    });
  const before = await colors();
  await expect(link).toHaveCSS('transition-duration', '0.16s');
  await link.hover();
  await expect.poll(async () => (await colors()).line).not.toBe(before.line);
  await expect
    .poll(async () => link.evaluate((el) => el.getAnimations().length))
    .toBe(0);
  const after = await colors();
  expect(after.line).toBe(after.ink);
  expect(after.ink).not.toBe(before.ink);
  await page.mouse.move(1, 1);
  await expect.poll(colors).toEqual(before);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(time('19:03'));
  await page.reload();
  await expect(page.locator('main')).toHaveAttribute('data-rendered', '');
  await expect(link).toHaveCSS('transition-duration', '0s');
  const twilight = await colors();
  await link.hover();
  expect((await colors()).ink).toBe(twilight.ink);
  expect((await colors()).line).not.toBe(twilight.line);
  await page.mouse.move(1, 1);
  await page.emulateMedia({ forcedColors: 'active' });
  await expect(link).toHaveCSS('text-decoration-line', 'underline');
});

test('the footer landmark includes profile, travel and email links', async ({
  page,
}) => {
  await page.goto('/');
  const footer = page.getByRole('navigation', { name: 'Links and contact' });
  await expect(footer.getByRole('link')).toHaveText([
    'LinkedIn',
    'GitHub',
    'Writing',
    'Whereabouts',
    'Write to me',
  ]);
});

test('phone footers group profiles above Whereabouts and contact', async ({
  page,
}) => {
  await page.goto('/');
  const footer = page.getByRole('navigation', { name: 'Links and contact' });
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [320, 480],
    [390, 844],
    [430, 932],
  ]) {
    await page.setViewportSize({ width, height });
    const [linkedin, github, writing, travel, contact] = await footer
      .getByRole('link')
      .evaluateAll((links) =>
        links.map((link) => {
          const { top, bottom, left, right } = link.getBoundingClientRect();
          return { top, bottom, left, right };
        })
      );
    expect(github.top).toBe(linkedin.top);
    expect(writing.top).toBe(linkedin.top);
    expect(github.left - linkedin.right).toBeCloseTo(24);
    expect(writing.left - github.right).toBeCloseTo(24);
    expect(travel.top - linkedin.bottom).toBeCloseTo(12);
    expect(travel.left).toBe(linkedin.left);
    expect(contact.top).toBe(travel.top);
    expect(contact.right).toBeCloseTo(
      await footer.evaluate((nav) => nav.getBoundingClientRect().right)
    );
  }
});

for (const { width, skip } of [
  { width: 1280, skip: false },
  { width: 390, skip: true },
]) {
  test(`Back resumes keyboard navigation at Whereabouts at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.setFixedTime(time('12:30'));
    await page.goto('/');
    const cat = page.getByRole('button', { name: 'Night lighting' });
    const link = page.getByRole('link', { name: 'Whereabouts' });
    const home = page.getByRole('link', { name: 'Back to home' });
    await expect(cat).toBeEnabled();
    await pressTab(page);
    await expect(
      page.getByRole('link', { name: 'Skip to links' })
    ).toBeFocused();
    await pressTab(page);
    await expect(cat).toBeFocused();
    await page.keyboard.press('Space');
    await expect(cat).toHaveAttribute('aria-pressed', 'true');
    if (skip) {
      const length = await page.evaluate(() => history.length);
      await pressTab(page, 'backward');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('navigation')).toBeFocused();
      expect(await page.evaluate(() => history.length)).toBe(length);
    }
    for (let i = 0; i < 4; i++) await pressTab(page);
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(home).toBeVisible();
    await page.goBack();
    await expect(link).toBeFocused();
    await page.goForward();
    await expect(home).toBeVisible();
    await page.goBack();
    await expect(cat).toBeEnabled();
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS('outline-style', 'solid');
    await expect(cat).toHaveAttribute('aria-pressed', 'true');
    await pressTab(page);
    await expect(
      page.getByRole('link', { name: 'Write to me by email' })
    ).toBeFocused();

    // Following the site's own home link creates a fresh entry.
    await pressTab(page, 'backward');
    await page.keyboard.press('Enter');
    await expect(home).toBeVisible();
    await home.press('Enter');
    await expect(cat).toBeEnabled();
    await expect(link).not.toBeFocused();
  });
}

test('reloading after a keyboard return does not replay focus', async ({
  page,
}) => {
  await page.goto('/');
  const cat = page.getByRole('button', { name: 'Night lighting' });
  const link = page.getByRole('link', { name: 'Whereabouts' });
  await expect(cat).toBeEnabled();
  await link.press('Enter');
  await expect(page.getByRole('link', { name: 'Back to home' })).toBeVisible();
  await page.goBack();
  await expect(link).toBeFocused();
  await pressTab(page);
  await page.reload();
  await expect(cat).toBeEnabled();
  await expect(link).not.toBeFocused();
});

test.describe('pointer navigation', () => {
  test.use({ hasTouch: true });

  for (const action of ['click', 'tap'] as const) {
    test(`Back after a ${action} leaves Whereabouts unfocused`, async ({
      page,
    }) => {
      await page.goto('/');
      const cat = page.getByRole('button', { name: 'Night lighting' });
      const link = page.getByRole('link', { name: 'Whereabouts' });
      await expect(cat).toBeEnabled();
      // Switching from keyboard to a pointer must not opt into restoration.
      await page.getByRole('link', { name: 'Writing' }).focus();
      await pressTab(page);
      await expect(link).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(
        page.getByRole('link', { name: 'Back to home' })
      ).toBeVisible();
      await page.goBack();
      await expect(link).toBeFocused();
      await link[action]();
      await expect(
        page.getByRole('link', { name: 'Back to home' })
      ).toBeVisible();
      await page.goBack();
      await expect(cat).toBeEnabled();
      await expect(link).not.toBeFocused();
    });
  }
});

for (const scheme of ['light', 'dark'] as const) {
  test(`forced colors keep focus on a solid ${scheme} system canvas`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.setFixedTime(time(scheme === 'light' ? '00:00' : '12:30'));
    await page.emulateMedia({
      colorScheme: scheme,
      forcedColors: 'active',
      reducedMotion: 'reduce',
    });
    await page.goto('/');
    const room = page.locator('main');
    const cat = page.getByRole('button', { name: 'Night lighting' });
    await expect(room).toHaveAttribute('data-rendered', '');
    await expect(page.locator('canvas')).toBeHidden();
    expect(
      await room.evaluate(
        (el) => getComputedStyle(el, '::before').backgroundImage
      )
    ).toBe('none');
    await pressTab(page);
    await pressTab(page);
    await expect(cat).toBeFocused();
    const status = () =>
      cat
        .locator('..')
        .evaluate((el) => getComputedStyle(el, '::after').content);
    const pressed = await cat.getAttribute('aria-pressed');
    expect(await status()).toContain(
      pressed === 'true' ? 'lighting on' : 'lighting off'
    );
    await page.keyboard.press('Space');
    await expect(cat).toHaveAttribute(
      'aria-pressed',
      String(pressed !== 'true')
    );
    await expect(page.locator('canvas')).toBeHidden();
    expect(await status()).toContain(
      pressed === 'true' ? 'lighting off' : 'lighting on'
    );
    await pressTab(page);
    const linkedin = page.getByRole('link', { name: 'LinkedIn' });
    await expect(linkedin).toBeFocused();
    await expect(linkedin).toHaveCSS('outline-style', 'solid');
    await page.emulateMedia({ forcedColors: 'none' });
    await expect(page.locator('canvas')).toBeVisible();
    expect(await status()).toBe('none');
  });
}

test('Back from a direct #links visit resumes at Whereabouts after fragment focus', async ({
  page,
}) => {
  await page.goto('/#links');
  const links = page.getByRole('navigation', { name: 'Links and contact' });
  const link = page.getByRole('link', { name: 'Whereabouts' });
  await expect(
    page.getByRole('button', { name: 'Night lighting' })
  ).toBeEnabled();
  await expect(links).toBeFocused();
  await link.press('Enter');
  await expect(page.getByRole('link', { name: 'Back to home' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/#links$/);
  await expect(link).toBeFocused();
  await pressTab(page);
  await expect(
    page.getByRole('link', { name: 'Write to me by email' })
  ).toBeFocused();
});

test('night lighting is ready before hydration and returns without a client script warning', async ({
  page,
}) => {
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (
      /Encountered a script tag|hydration failed|hydrated but/i.test(
        message.text()
      )
    )
      warnings.push(message.text());
  });
  await page.clock.setFixedTime(time('00:00'));
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/_next/static/**/*.js*', async (route) => {
    await gate;
    await route.continue();
  });
  const cat = page.getByRole('button', { name: 'Night lighting' });
  const room = page.locator('main');
  const theme = page.locator('meta[name="theme-color"]');
  const layout = () =>
    room.locator('h1, button, p, nav a').evaluateAll((elements) =>
      elements.map((element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return [x, y, width, height];
      })
    );
  let initialLayout: number[][];
  try {
    await page.goto('/', { waitUntil: 'commit' });
    await expect(cat).toBeDisabled();
    await expect(room).toHaveAttribute('data-dark', '');
    await expect(theme.first()).toHaveAttribute('content', '#121e2e');
    await expect(page.locator('html')).toHaveCSS(
      'background-color',
      'rgb(18, 30, 46)'
    );
    await expect(page.locator('body')).toHaveCSS(
      'background-color',
      'rgb(18, 30, 46)'
    );
    expect(
      await room.evaluate(
        (el) => getComputedStyle(el, '::before').backgroundImage
      )
    ).toContain('/room/stills/0.webp');
    await expect(room.locator('nav a')).toHaveCount(5);
    // WebKit waits for page load before resolving fonts.ready. The scripts
    // blocking load are deliberately paused until we measure the static page.
    await room.locator('h1').evaluate(async (heading) => {
      const { fontFamily, fontSize, fontWeight } = getComputedStyle(heading);
      await document.fonts.load(`${fontWeight} ${fontSize} ${fontFamily}`);
    });
    initialLayout = await layout();
  } finally {
    release();
  }
  await expect(cat).toBeEnabled();
  expect(await layout()).toEqual(initialLayout);
  await expect(theme).toHaveCount(1);
  await page.getByRole('link', { name: 'Whereabouts' }).click();
  await expect(page.getByRole('link', { name: 'Back to home' })).toBeVisible();
  await expect(theme).toHaveCount(1);
  await expect(theme).toHaveAttribute('content', '#121e2e');
  await page.goBack();
  await expect(cat).toBeEnabled();
  await expect(room).toHaveAttribute('data-dark', '');
  expect(warnings).toEqual([]);
  await expect(theme).toHaveAttribute('content', '#121e2e');
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(
    1
  );
  await expect(room.locator('script:not([type])')).toHaveCount(0);
});
