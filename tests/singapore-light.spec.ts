import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { createCanopy } from '../src/components/home/canopy';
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
    expect(Number(properties.get('--sun'))).toBeCloseTo(sun);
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

test('the ink switch keeps leaf detail and eases the wall behind the text', () => {
  const pixels = new Uint8ClampedArray(width * height * 4);
  const render = createProjection(
    pixels.slice().fill(205),
    pixels.slice().fill(30)
  );
  const transition = {
    top: 81,
    right: 534,
    fadeX: 78,
    fadeY: 52,
    lower: 260,
    range: 0.36,
  };
  const sample = (sun: number) => {
    const light = blend(lightingAt(0), lightingAt(750), sun);
    const frame = { light, time: 0, power: 1, phase: 0, transition };
    render(frame, pixels);
    const green = (x: number, y: number) => pixels[4 * (y * width + x) + 1];
    const leaves = [];
    for (let x = 560; x < 700; x++) leaves.push(green(x, 136));
    // At the changeover, the same background must support black and white.
    const i = 4 * (310 * width + 300);
    const [r, g, b] = Array.from(pixels.slice(i, i + 3), (channel) => {
      const v = channel / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return { leaves, luminance };
  };
  const before = sample(0.499);
  const after = sample(0.501);
  expect(before.luminance).toBeCloseTo(after.luminance, 2);
  expect(1.05 / (before.luminance + 0.05)).toBeGreaterThanOrEqual(4.5);
  expect((after.luminance + 0.05) / 0.05).toBeGreaterThanOrEqual(4.5);
  expect(Math.max(...after.leaves) - Math.min(...after.leaves)).toBeGreaterThan(
    15
  );
  const changes = after.leaves.map((v, i) => Math.abs(v - before.leaves[i]));
  expect(Math.max(...changes)).toBeLessThan(3);
});

test('the soft fade tracks moving text and clears its old position after reflow', () => {
  const pixels = new Uint8ClampedArray(width * height * 4);
  const render = createProjection(
    pixels.slice().fill(230),
    pixels.slice().fill(70)
  );
  const light = blend(lightingAt(0), lightingAt(750), 0.5);
  const sample = (left: number, offset: number) => {
    const patch = {
      large: false,
      left,
      right: left + 60,
      top: 350,
      bottom: 370,
      feather: 80,
    };
    const transition = {
      top: 81,
      right: 534,
      fadeX: 78,
      fadeY: 52,
      lower: 260,
      range: 0.36,
      text: { strength: 1, patches: [patch], offset },
    };
    render({ light, time: 0, power: 1, phase: 0, transition }, pixels);
    return pixels[4 * (360 * width + 300) + 1];
  };
  const underText = sample(270, 0);
  const edge = sample(270, 50);
  const clear = sample(500, 0);
  expect(underText).toBeGreaterThan(110);
  expect(underText).toBeLessThan(125);
  expect(edge).toBeGreaterThan(underText + 5);
  expect(edge).toBeLessThan(clear - 5);
  expect(sample(270, 0)).toBe(underText);
});

test('the canopy keeps soft edges and clears them when shadows recede', () => {
  const tree = createCanopy();
  const sample = (x: number, y: number) => (y - tree.y) * tree.width + x;
  // Reference values from the full-canvas blur at the left and lower
  // edges of a dawn gust. Both are outside the leaves at noon.
  const left = sample(148, 0);
  const lower = sample(566, 366);
  const dawn = tree.render(lightingAt(405), 1.75, 1.13, 2);
  expect([dawn[left], dawn[lower]]).toEqual([6, 15]);

  const noon = tree.render(lightingAt(750), 0);
  expect([noon[left], noon[lower]]).toEqual([0, 0]);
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
