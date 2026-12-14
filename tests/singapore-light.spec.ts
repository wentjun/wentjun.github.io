import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import {
  blend,
  initialLighting,
  lightingAt,
  singaporeMinute,
  stillAt,
  stillMinutes,
} from '../src/components/home/lighting';
import {
  createProjection,
  height,
  width,
} from '../src/components/home/projection';

test('Singapore time crosses midnight at 16:00 UTC', () => {
  expect(singaporeMinute(Date.UTC(2026, 11, 13, 15, 59))).toBe(1439);
  expect(singaporeMinute(Date.UTC(2026, 11, 13, 16))).toBe(0);
  expect(lightingAt(1440)).toEqual(lightingAt(0));
});

test('the first paint and hydrated room agree across both twilights', () => {
  const run = new Function('document', 'Date', initialLighting);
  for (let minute = 0; minute < 1440; minute++) {
    let dark = false;
    const properties = new Map<string, string>();
    const room = {
      toggleAttribute: (_name: string, value: boolean) => {
        dark = value;
      },
      style: {
        setProperty: (name: string, value: string) =>
          properties.set(name, value),
      },
    };
    run(
      { currentScript: { parentElement: room }, querySelector: () => null },
      { now: () => Date.UTC(2026, 11, 13, -8, minute) }
    );
    const { sun } = lightingAt(minute);
    expect(dark).toBe(sun < 0.5);
    expect(properties.get('--still')).toBe(stillAt(minute, dark));
    expect(parseFloat(properties.get('--crop-y') ?? '')).toBeCloseTo(
      50 - 35 * sun
    );
  }
});

test('the static host has the matching wall for every sampled light', () => {
  for (const minute of stillMinutes) {
    expect(existsSync(`public/room/stills/${minute}.webp`)).toBe(true);
    expect(stillAt(minute, lightingAt(minute).sun < 0.5)).toBe(
      `url("/room/stills/${minute}.webp")`
    );
  }
});

test('evening light changes the projection and blending preserves the endpoints', () => {
  const midday = lightingAt(750),
    gold = lightingAt(1110),
    blue = lightingAt(1150),
    moon = lightingAt(0);
  expect(midday.sun).toBe(1);
  expect(gold.stretch).toBeGreaterThan(midday.stretch);
  expect(gold.red).toBeGreaterThan(midday.red);
  expect(blue.sun).toBeLessThan(0.5);
  expect(blue.b).toBeGreaterThan(gold.b);
  expect(moon.sun).toBe(0);
  expect(blend(gold, moon, 0)).toEqual(gold);
  expect(blend(gold, moon, 1)).toEqual(moon);
  expect(blend(gold, moon, 0.5).sun).toBeCloseTo(gold.sun / 2);
});

test('a gust moves the canopy, leaves the lower wall still and settles back into the same light', () => {
  const pixels = new Uint8ClampedArray(width * height * 4);
  const render = createProjection(
    pixels.slice().fill(205),
    pixels.slice().fill(30)
  );
  const pose = { light: lightingAt(1110), time: 0, power: 1, phase: 0 };
  render(pose, pixels);
  const still = Buffer.from(pixels);
  const current = Buffer.from(pixels.buffer);
  render({ ...pose, time: 1.75 }, pixels);
  expect(still.equals(current)).toBe(false);
  const lastRows = (height - 32) * width * 4;
  expect(still.subarray(lastRows).equals(current.subarray(lastRows))).toBe(
    true
  );
  render({ ...pose, time: 6.5 }, pixels);
  expect(still.equals(current)).toBe(true);
  render({ ...pose, light: lightingAt(1150) }, pixels);
  expect(still.subarray(lastRows).equals(current.subarray(lastRows))).toBe(
    false
  );
});
