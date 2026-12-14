const { chromium, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.env.A11Y_OUTPUT_DIR || 'test-results/a11y');
fs.mkdirSync(root, { recursive: true });
const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000/';
const phase = process.argv[2] || 'audit';

function scan(page) {
  return page.evaluate(async () => {
    const r = await axe.run(document, {
      runOnly: {
        type: 'tag',
        values: [
          'wcag2a',
          'wcag2aa',
          'wcag21a',
          'wcag21aa',
          'wcag22aa',
          'best-practice',
        ],
      },
    });
    const trim = (item) => ({
      id: item.id,
      impact: item.impact,
      description: item.description,
      help: item.help,
      helpUrl: item.helpUrl,
      nodes: item.nodes.map((n) => ({
        target: n.target,
        summary: n.failureSummary,
        any: n.any.map((c) => ({
          id: c.id,
          message: c.message,
          data: c.data,
        })),
      })),
    });
    return {
      version: r.testEngine.version,
      violations: r.violations.map(trim),
      incomplete: r.incomplete.map(trim),
      passes: r.passes.length,
    };
  });
}

async function audit(browser) {
  const errors = [];
  const reports = [];

  for (const [width, height] of [
    [1440, 1000],
    [390, 844],
    [320, 480],
    [480, 320],
  ]) {
    // Reloading the same history entry would preserve the prior night override.
    const page = await browser.newPage({
      reducedMotion: 'reduce',
      viewport: { width, height },
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.setFixedTime(new Date('2026-12-14T12:30:00+08:00'));
    const cat = page.getByRole('button', { name: 'Night lighting' });
    const room = page.locator('main');
    const links = page.getByRole('navigation', { name: 'Links and contact' });
    await page.goto(baseURL);
    await expect(cat).toBeEnabled();
    await expect(room).toHaveAttribute('data-rendered', '');
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: 'nextjs-portal{display:none}' });
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    for (const light of ['day', 'night']) {
      if (light === 'night') {
        await cat.click();
        await expect(room).toHaveAttribute('data-dark', '');
      } else {
        await expect(room).not.toHaveAttribute('data-dark', '');
      }
      await expect(cat).toHaveAttribute(
        'aria-pressed',
        String(light === 'night')
      );
      await expect(links.getByRole('link')).toHaveCount(5);
      const result = await scan(page);
      reports.push({ width, height, light, ...result });
      console.log(
        JSON.stringify({
          width,
          height,
          light,
          violations: result.violations.map((r) => r.id),
          incomplete: result.incomplete.map((r) => r.id),
        })
      );
    }
    await page.close();
  }
  fs.writeFileSync(
    path.join(root, `axe-${phase}.json`),
    JSON.stringify({ baseURL, phase, errors, reports }, null, 2)
  );
  if (errors.length || reports.some((r) => r.violations.length))
    process.exitCode = 1;
  console.log(`Accessibility report: ${path.join(root, `axe-${phase}.json`)}`);
}

(async () => {
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL,
  });
  try {
    await audit(browser);
  } finally {
    await browser.close();
  }
})();
