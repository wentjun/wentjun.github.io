import { expect, test } from '@playwright/test';
import travel from '../content/travel.json';
import schema from '../content/travel.schema.json';
import { getCountryHighlights } from '../src/app/whereabouts/country-highlights';
import {
  formatMonth,
  getVisitState,
  type Visit,
} from '../src/components/whereabouts/places';

const visit: Visit = {
  id: 'tokyo-2026-05',
  city: 'Tokyo',
  country: 'Japan',
  latitude: 35.68,
  longitude: 139.69,
  month: '2026-05',
};
const fixture = () => ({
  currentLocation: {
    id: 'singapore',
    city: 'Singapore',
    country: 'Singapore',
    latitude: 1.29,
    longitude: 103.85,
  },
  visits: [{ ...visit }],
});

test('classifies visits at month precision, including year boundaries', () => {
  expect(getVisitState(undefined, '2026-05')).toBe('current');
  expect(getVisitState(visit, '2026-04')).toBe('future');
  expect(getVisitState(visit, '2026-05')).toBe('past');
  expect(getVisitState(visit, '2026-06')).toBe('past');
  expect(getVisitState({ ...visit, month: '2027-01' }, '2026-12')).toBe(
    'future'
  );
  expect(getVisitState({ ...visit, month: '2025-12' }, '2026-01')).toBe('past');
});

test('formats dates consistently across repeated calls and year boundaries', () => {
  expect(formatMonth('2025-12')).toBe('December 2025');
  expect(formatMonth('2026-01')).toBe('January 2026');
  expect(formatMonth('2026-05')).toBe('May 2026');
  expect(formatMonth('2025-12')).toBe('December 2025');
});

test('validates the maintained record and includes only its country highlights', () => {
  const highlights = getCountryHighlights();
  const expected = [
    ...new Set([
      travel.currentLocation.country,
      ...travel.visits.map((v) => v.country),
    ]),
  ].sort();
  expect(Object.keys(highlights).sort()).toEqual(expected);
  for (const path of Object.values(highlights)) expect(path).toMatch(/^M.+Z$/);
});

test('adds countries automatically and preserves the current location on repeat visits', () => {
  const record = fixture();
  record.visits.push({ ...visit, id: 'tokyo-2027-05', month: '2027-05' });
  const snapshot = structuredClone(record);
  const highlights = getCountryHighlights(record);
  expect(Object.keys(highlights).sort()).toEqual(['Japan', 'Singapore']);
  expect(highlights.Japan.length).toBeGreaterThan(100);
  expect(record).toEqual(snapshot);
});

test('resolves country aliases to matching geometry', () => {
  const record = fixture();
  record.visits = [{ ...visit, country: 'Türkiye' }];
  const aliased = getCountryHighlights(record).Türkiye;
  record.visits = [{ ...visit, country: 'Turkey' }];
  expect(getCountryHighlights(record).Turkey).toBe(aliased);
});

test('accepts Vatican and Vatican City for visits and the current location', () => {
  for (const country of ['Vatican', 'Vatican City']) {
    expect(schema.$defs.place.properties.country.enum).toContain(country);
    expect(schema.$defs.visit.properties.country.enum).toContain(country);
    const record = fixture();
    record.currentLocation.country = country;
    record.visits[0].country = country;
    expect(getCountryHighlights(record)[country]).toMatch(/^M.+Z$/);
  }
});

test('accepts an empty travel history', () => {
  expect(
    Object.keys(getCountryHighlights({ ...fixture(), visits: [] }))
  ).toEqual(['Singapore']);
});

test('journey metadata is visit-only', () => {
  const r = fixture();
  const v = { ...visit, tripId: 'italy-2026', isResidence: true };
  expect(() => getCountryHighlights({ ...r, visits: [v] })).not.toThrow();
  for (const extra of [
    { tripId: ' ' },
    { isResidence: 'yes' },
    { tripID: 'x' },
  ])
    expect(() =>
      getCountryHighlights({ ...r, visits: [{ ...visit, ...extra }] })
    ).toThrow(/visits\[0\]/);
  expect(() =>
    getCountryHighlights({
      ...r,
      currentLocation: { ...r.currentLocation, tripId: 'x' },
    })
  ).toThrow(/currentLocation/);
});

test('accepts shared trip IDs, explicit false and missing optional fields', () => {
  const record = fixture();
  const visits = [
    { ...visit, tripId: 'japan-2026' },
    { ...visit, id: 'return-visit', tripId: 'japan-2026', isResidence: false },
    { ...visit, id: 'separate-visit' },
  ];
  expect(() =>
    getCountryHighlights({ ...record, visits, $schema: './travel.schema.json' })
  ).not.toThrow();
});

test('rejects unknown root fields and non-string $schema', () => {
  expect(() => getCountryHighlights({ ...fixture(), extra: true })).toThrow(
    'extra'
  );
  expect(() => getCountryHighlights({ ...fixture(), $schema: 42 })).toThrow(
    '$schema'
  );
});

for (const extra of [
  { tripId: 'x' },
  { isResidence: false },
  { month: '2026-05' },
  { note: 'test' },
  { extra: true },
]) {
  test(`rejects ${Object.keys(extra)[0]} on currentLocation`, () => {
    const record = fixture();
    expect(() =>
      getCountryHighlights({
        ...record,
        currentLocation: { ...record.currentLocation, ...extra },
      })
    ).toThrow(/currentLocation/);
  });
}

for (const [field, value, error] of [
  ['id', '', 'visits[0].id must be a non-empty string'],
  ['id', 'Tokyo 2026', 'visits[0].id must use lowercase'],
  ['id', 'singapore', 'visits[0].id duplicates'],
  ['city', '  ', 'visits[0].city must be a non-empty string'],
  ['country', 'Atlantis', 'is not recognized'],
  ['month', '2026-13', 'visits[0].month must be YYYY-MM'],
  ['month', '2026-00', 'visits[0].month must be YYYY-MM'],
  ['month', '2026-5', 'visits[0].month must be YYYY-MM'],
  ['month', '2026-05-01', 'visits[0].month must be YYYY-MM'],
  ['latitude', 91, 'visits[0].latitude must be a number'],
  ['latitude', Number.NaN, 'visits[0].latitude must be a number'],
  ['longitude', -181, 'visits[0].longitude must be a number'],
  ['longitude', '139.69', 'visits[0].longitude must be a number'],
  ['note', 42, 'visits[0].note must be text'],
  ['tripId', '', 'visits[0].tripId must use lowercase'],
  ['tripId', ' ', 'visits[0].tripId must use lowercase'],
  ['tripId', 'Japan-2026', 'visits[0].tripId must use lowercase'],
  ['tripId', '-japan', 'visits[0].tripId must use lowercase'],
  ['tripId', 'japan_2026', 'visits[0].tripId must use lowercase'],
  ['tripId', 42, 'visits[0].tripId must use lowercase'],
  ['isResidence', 'yes', 'visits[0].isResidence must be a boolean'],
  ['isResidence', null, 'visits[0].isResidence must be a boolean'],
  ['tripID', 'x', 'visits[0].tripID'],
] as const) {
  test(`rejects invalid ${field}: ${String(value)}`, () => {
    const record = fixture();
    const invalid = {
      ...record,
      visits: [{ ...record.visits[0], [field]: value }],
    };
    expect(() => getCountryHighlights(invalid)).toThrow(error);
  });
}

test('rejects duplicate visit IDs and malformed record containers', () => {
  const record = fixture();
  record.visits.push({ ...visit });
  expect(() => getCountryHighlights(record)).toThrow('visits[1].id duplicates');
  expect(() => getCountryHighlights(null)).toThrow(
    'content/travel.json: expected'
  );
  expect(() => getCountryHighlights({ ...fixture(), visits: {} })).toThrow(
    'expected currentLocation'
  );
  expect(() =>
    getCountryHighlights({ ...fixture(), currentLocation: null })
  ).toThrow('currentLocation must be an object');
});
