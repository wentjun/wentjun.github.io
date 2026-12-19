import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import travel from '../content/travel.json';
import { getCountryNames } from '../src/app/whereabouts/country-highlights';
import {
  type Chunk,
  decodeRings,
} from '../src/components/whereabouts/geography';
import atlas from '../src/data/country-atlas.json';

function geometry(): Chunk[] {
  return JSON.parse(readFileSync('public/whereabouts/geometry.json', 'utf8'));
}

test('covers the maintained country vocabulary', () => {
  const chunks = geometry();
  const names = new Set(chunks.map(([name]) => name));
  expect(Object.keys(atlas.shapes).filter((name) => !names.has(name))).toEqual(
    []
  );
  expect(names.has('water')).toBe(true);
  expect(getCountryNames().Türkiye).toBe('Turkey');
});

test('resolves every alias and normalizes input through travel validation', () => {
  const expected = {
    ...Object.fromEntries(
      Object.keys(atlas.shapes).map((name) => [name, name])
    ),
    ...atlas.aliases,
    ' vat ': 'Vatican',
  };
  const record = {
    currentLocation: travel.currentLocation,
    visits: Object.keys(expected).map((country, i) => ({
      ...travel.visits[0],
      country,
      id: `visit-${i}`,
    })),
  };
  expect(getCountryNames(record)).toMatchObject(expected);
  expect(() =>
    getCountryNames({
      ...record,
      visits: [{ ...record.visits[0], latitude: 91 }],
    })
  ).toThrow(/latitude/);
});

test('retains Canadian coastlines, polar coverage and lake masks', () => {
  const chunks = geometry();
  expect(
    chunks.some(([name, w, , e]) => name === 'Canada' && w < -123 && e > -80)
  ).toBe(true);
  expect(chunks.some(([name, , s]) => name === 'Antarctica' && s === -90)).toBe(
    true
  );
  expect(
    chunks.some(([name, w, , e]) => name === 'water' && w < -90 && e > -86)
  ).toBe(true);
});

test('decodes every polygon with closed, bounded rings', () => {
  const invalid = geometry().filter((chunk) => {
    const [, w, s, e, n] = chunk;
    const rings = decodeRings(chunk);
    return (
      !rings.length ||
      rings.some(
        (ring) =>
          ring.length < 4 ||
          ring[0][0] !== ring.at(-1)?.[0] ||
          ring[0][1] !== ring.at(-1)?.[1] ||
          ring.some(([x, y]) => !(w <= x && x <= e && s <= y && y <= n))
      )
    );
  });
  expect(invalid.map(([name]) => name)).toEqual([]);
});

test('round trips signed jumps and hole boundaries and drops collapsed holes', () => {
  const hole = [
    [-100, -40],
    [-100, -39.999],
    [-99.8, -40],
    [-100, -40],
  ];
  const polygon = [
    [
      [-170, -70],
      [170, -70],
      [170, 70],
      [-170, 70],
      [-170, -70],
    ],
    hole,
    [
      [0, 0],
      [0, 0.0001],
      [0.0001, 0],
      [0, 0],
    ],
  ];
  const chunk = JSON.parse(
    execFileSync(
      'python3',
      [
        '-c',
        `import json,runpy,sys
encode=runpy.run_path("scripts/generate-journey-map.py")["encode_polygon"]
print(json.dumps(encode("fixture",json.load(sys.stdin))))`,
      ],
      { input: JSON.stringify(polygon), encoding: 'utf8' }
    )
  );
  const [outer, ...holes] = decodeRings(chunk);
  expect(holes).toEqual([hole]);
  expect(
    outer.filter(([x, y]) => Math.abs(x) === 170 && Math.abs(y) === 70)
  ).toEqual(polygon[0]);
});

test('rejects missing, malformed, truncated and open geometry', () => {
  const chunk = geometry()[0];
  const bytes = Buffer.from(chunk[5], 'base64');
  bytes[bytes.length - 1] ^= 1;
  for (const value of [
    undefined,
    [],
    [...chunk.slice(0, 5), ''],
    [...chunk.slice(0, 5), '!!!'],
    [...chunk.slice(0, 5), 'BAA='],
    [...chunk.slice(0, 5), bytes.toString('base64')],
  ]) {
    expect(() => decodeRings(value as Chunk)).toThrow();
  }
});
