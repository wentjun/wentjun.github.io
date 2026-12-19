import { expect, test } from '@playwright/test';
import { buildJourneys } from '../src/components/whereabouts/journeys';
import {
  currentLocation,
  formatMonth,
  visits,
} from '../src/components/whereabouts/places';

const development = process.env.TEST_ROOM_DEBUG === '1';
const groups = buildJourneys(visits);

test('Whereabouts tools require a local development build and an explicit query', async ({
  page,
}) => {
  const panel = page.getByRole('complementary', {
    name: 'Whereabouts controls',
  });
  for (const url of [
    '/whereabouts',
    '/whereabouts?debug=false',
    '/whereabouts?debug=true',
  ]) {
    await page.goto(url);
    await expect(page.locator('[data-keeper]')).toBeVisible();
    if (development && url.endsWith('=true')) await expect(panel).toBeVisible();
    else await expect(panel).toHaveCount(0);
  }
});

if (development) {
  test('inspect trips and preview a different month without changing the record', async ({
    page,
  }) => {
    await page.goto('/whereabouts?debug=true');
    const panel = page.getByRole('complementary', {
      name: 'Whereabouts controls',
    });
    const select = panel.getByRole('combobox', { name: 'Journey' });
    await expect(select.locator('option')).toHaveCount(groups.length + 1);
    for (const group of groups.filter((g) => g.items[0].tripId)) {
      await expect(
        select.locator('option').filter({ hasText: group.items[0].tripId })
      ).not.toHaveCount(0);
    }
    const trip = groups.find((g) => g.items[0].tripId && g.items.length > 1);
    if (!trip) throw Error('Expected a multi-stop trip');
    await select.selectOption(trip.id);
    const stops = panel.getByRole('listitem');
    await expect(stops).toHaveCount(trip.items.length);
    const visit = trip.items[1];
    await expect(stops.nth(1)).toContainText(visit.city);
    await expect(stops.nth(1)).toContainText(formatMonth(visit.month));
    await stops.nth(1).getByRole('button').click();
    const pin = page.locator('[data-selected-pin]');
    await expect(pin).toHaveAttribute('data-place', visit.id);
    const month = panel.getByLabel('Preview month');
    await month.fill('2000-01');
    await month.press('ArrowLeft');
    await expect(page.getByRole('status')).toContainText('Heading to');
    await month.fill('2099-12');
    await expect(page.getByRole('status')).toContainText('Was in');
    await expect(pin).toHaveAttribute('data-place', visit.id);
    await panel.getByRole('button', { name: 'Map', exact: true }).click();
    await expect(panel).toContainText(visit.id);
    await expect(panel).toContainText('Camera bounds');
    await expect(panel).toContainText('Visible pins');
    await expect(panel).toContainText('Caption');
    await panel.getByRole('button', { name: 'Reset' }).click();
    await expect(pin).toHaveAttribute('data-place', currentLocation.id);
    await expect(month).toHaveValue('');
    const automatic = groups.find((g) => !g.items[0].tripId);
    if (automatic) {
      await select.selectOption(automatic.id);
      await expect(
        panel.getByRole('heading', { name: 'Automatic group' })
      ).toBeVisible();
      await expect(stops).toHaveCount(automatic.items.length);
      await panel.getByRole('button', { name: 'All trips' }).click();
      await expect(select).toHaveValue('');
    }
  });
  test('light and Curl controls reset and leave with the journal', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/whereabouts?debug=true');
    const panel = page.getByRole('complementary', {
      name: 'Whereabouts controls',
    });
    const button = (name: string) =>
      panel.getByRole('button', { name, exact: true });
    const atlas = page.locator('[data-atlas]');
    await button('Light').click();
    const slider = panel.getByRole('slider', { name: 'Singapore time' });
    await slider.fill('0');
    await expect(atlas).toHaveAttribute('data-dark', '');
    await slider.fill('750');
    await expect(atlas).not.toHaveAttribute('data-dark', '');
    await button('Breeze').click();
    await expect(button('Replay breeze')).toBeVisible();
    await button('Curl').click();
    const cat = page.locator('[data-keeper]');
    await button('Wake').click();
    await expect(cat).not.toHaveAttribute('data-asleep', '');
    await button('Slow blink').click();
    await expect(cat).toHaveAttribute('data-slow', '');
    await button('Sleep').click();
    await expect(cat).toHaveAttribute('data-asleep', '');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(button('Wake')).toBeDisabled();
    await button('Light').click();
    await expect(button('Breeze')).toBeDisabled();
    await button('Go live').click();
    await expect(button('Live')).toHaveAttribute('aria-pressed', 'true');
    await button('Collapse controls').click();
    await expect(slider).toHaveCount(0);
    await button('Whereabouts controls').click();
    await expect(slider).toBeVisible();
    await page.locator('header a').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(panel).toHaveCount(0);
  });
}
