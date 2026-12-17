import { expect, test } from '@playwright/test';

const canonicalUrl = 'https://wentjun.com/';
const title = 'Wen Tjun: Full-stack builder';
const description =
  'I’m Wen Tjun, a full-stack builder in Singapore, helping scale one of South Korea’s most popular streaming services. I’m building towards a world where AI makes everyday life a little simpler, a little more beautiful.';
const profileUrls = [
  'https://www.freecodecamp.org/news/author/wentjun/',
  'https://github.com/wentjun',
  'https://gitnation.com/person/chan_wen_tjun',
  'https://stackoverflow.com/users/10959940/wentjun',
  'https://www.linkedin.com/in/wentjun/',
];

test('exports identity JSON-LD matching the page and visible profile links', async ({
  page,
  request,
}) => {
  const response = await request.get('/');
  expect(response.ok()).toBe(true);
  const html = await response.text();
  expect(html).toContain('application/ld+json');

  await page.goto('/');
  const jsonLd = JSON.parse(
    await page
      .locator('script[type="application/ld+json"]')
      .evaluate((script) => script.textContent ?? '')
  );
  expect(jsonLd).toEqual({
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@id': 'https://wentjun.com/#person',
      '@type': 'Person',
      name: 'Wen Tjun',
      givenName: 'Wen Tjun',
      familyName: 'Chan',
      url: canonicalUrl,
      description,
      sameAs: expect.arrayContaining(profileUrls),
    },
  });
  expect(jsonLd.mainEntity.sameAs).toHaveLength(profileUrls.length);

  const visibleProfileUrls = await page
    .getByRole('navigation', { name: 'Links and contact' })
    .locator('a[href^="https://"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  expect(visibleProfileUrls).toHaveLength(3);
  expect(jsonLd.mainEntity.sameAs).toEqual(
    expect.arrayContaining(visibleProfileUrls)
  );
});

test('exports complete Open Graph and Twitter preview metadata', async ({
  page,
  request,
}) => {
  await page.goto('/');
  const imagePath = '/social-preview.png?v=builder';
  const imageUrl = new URL(imagePath, canonicalUrl).href;
  const imageAlt =
    'Wen Tjun: Full-stack builder. A black cat peeks over his name.';

  await expect(page).toHaveTitle(title);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    'content',
    canonicalUrl
  );
  for (const [property, value] of [
    ['title', title],
    ['description', description],
  ]) {
    await expect(
      page.locator(`meta[property="og:${property}"]`)
    ).toHaveAttribute('content', value);
    await expect(
      page.locator(`meta[name="twitter:${property}"]`)
    ).toHaveAttribute('content', value);
  }
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    description
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    canonicalUrl
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    imageUrl
  );
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
    'content',
    imageAlt
  );
  await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute(
    'content',
    '1200'
  );
  await expect(
    page.locator('meta[property="og:image:height"]')
  ).toHaveAttribute('content', '630');
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    'content',
    'summary_large_image'
  );
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
    'content',
    imageUrl
  );
  await expect(page.locator('meta[name="twitter:image:alt"]')).toHaveAttribute(
    'content',
    imageAlt
  );

  const imageResponse = await request.get(imagePath);
  expect(imageResponse.ok()).toBe(true);
  expect(imageResponse.headers()['content-type']).toContain('image/png');
  const dimensions = await page.evaluate(async (path) => {
    const image = new Image();
    image.src = path;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }, imagePath);
  expect(dimensions).toEqual([1200, 630]);
});

test('the share artwork matches the homepage title', async ({ page }) => {
  await page.goto('/social-preview.svg');
  const lines = await page.locator('svg text').allTextContents();
  expect(lines.join(': ')).toBe(`${title}.`);
});

test('the manifest and installed icons use the daylight identity', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    'href',
    '/manifest.webmanifest'
  );
  const manifest = await request.get('/manifest.webmanifest');
  expect(manifest.ok()).toBe(true);
  expect(await manifest.json()).toMatchObject({
    name: 'Wen Tjun',
    short_name: 'Wen Tjun',
    start_url: '/',
    display: 'standalone',
    theme_color: '#cedbd8',
    background_color: '#cedbd8',
    icons: [{ src: '/icon.png?v=room', sizes: '512x512', type: 'image/png' }],
  });
  for (const [rel, path] of [
    ['icon', 'favicon.ico'],
    ['icon', 'favicon.svg'],
    ['apple-touch-icon', 'apple-touch-icon.png'],
  ]) {
    await expect(
      page.locator(`link[rel="${rel}"][href="/${path}?v=room"]`)
    ).toHaveCount(1);
    expect((await request.get(`/${path}?v=room`)).ok()).toBe(true);
  }
  expect((await request.get('/icon.png?v=room')).ok()).toBe(true);
});

test('exports crawl files for both public pages', async ({ request }) => {
  const robotsResponse = await request.get('/robots.txt');
  expect(robotsResponse.ok()).toBe(true);
  expect(robotsResponse.headers()['content-type']).toContain('text/plain');
  expect((await robotsResponse.text()).trim()).toBe(
    `User-Agent: *\nAllow: /\n\nSitemap: ${canonicalUrl}sitemap.xml`
  );

  const sitemapResponse = await request.get('/sitemap.xml');
  expect(sitemapResponse.ok()).toBe(true);
  expect(sitemapResponse.headers()['content-type']).toContain(
    'application/xml'
  );
  const sitemap = await sitemapResponse.text();
  expect(sitemap.match(/<url>/g)).toHaveLength(2);
  expect(sitemap).toContain(`<loc>${canonicalUrl}</loc>`);
  expect(sitemap).toContain(`<loc>${canonicalUrl}whereabouts</loc>`);
  expect(sitemap).not.toMatch(/<(lastmod|changefreq|priority)>/);
});
