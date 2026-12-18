import { expect, test } from '@playwright/test';
import {
  buildJourneys,
  journeyMemory,
  returnVisit,
} from '../src/components/whereabouts/journeys';
import type { Visit } from '../src/components/whereabouts/places';

function stop(
  id: string,
  city: string,
  month: string,
  extra: Partial<Visit> = {}
): Visit {
  return {
    id,
    city,
    country: 'Italy',
    month,
    latitude: 45,
    longitude: 10,
    ...extra,
  };
}

test('same-month neighbors stay separate', () => {
  const stops = ['milan', 'venice', 'rome'].map((id, i) => ({
    id,
    city: id,
    country: 'Italy',
    month: '2026-11',
    latitude: 45,
    longitude: 10,
    ...(i < 2 ? { tripId: 'italy-2026' } : {}),
  }));
  expect(buildJourneys(stops).map((g) => g.items.map((v) => v.id))).toEqual([
    ['venice', 'milan'],
    ['rome'],
  ]);
  expect(buildJourneys([])).toEqual([]);
});

test('sorts journeys by latest month and reverses stable month order into itinerary order', () => {
  const visits = [
    stop('old', 'Rome', '2025-12', { tripId: 'winter' }),
    stop('new', 'Venice', '2026-01', { tripId: 'winter' }),
    stop('later', 'Milan', '2026-02'),
    stop('mid', 'Vaduz', '2026-01', {
      tripId: 'winter',
      country: 'Liechtenstein',
      note: 'A note',
    }),
  ];
  const snapshot = structuredClone(visits);
  const groups = buildJourneys(visits);
  expect(groups.map((g) => g.items.map((v) => v.id))).toEqual([
    ['later'],
    ['old', 'mid', 'new'],
  ]);
  expect(groups[1]).toMatchObject({
    countries: ['Italy', 'Liechtenstein'],
    firstMonth: '2025-12',
    lastMonth: '2026-01',
    defaultId: 'old',
  });
  expect(groups[1].items[1].note).toBe('A note');
  expect(visits).toEqual(snapshot);
});

test('a residence uses file order and is the default stop', () => {
  const group = buildJourneys([
    stop('gothenburg', 'Gothenburg', '2016-08', { country: 'Sweden' }),
    stop('stockholm', 'Stockholm', '2016-08', {
      country: 'Sweden',
      isResidence: true,
    }),
  ])[0];
  expect(group.items.map((v) => v.id)).toEqual(['gothenburg', 'stockholm']);
  expect(group.defaultId).toBe('stockholm');
});

test('return links use exact city and country and exclude repeats within the same journey', () => {
  const groups = buildJourneys([
    stop('one', 'Auckland', '2024-11', {
      country: 'New Zealand',
      tripId: 'nz',
    }),
    stop('two', 'Auckland', '2024-10', {
      country: 'New Zealand',
      tripId: 'nz',
    }),
    stop('other-country', 'Auckland', '2024-11', { country: 'Italy' }),
    stop('similar-name', 'auckland', '2023-01', { country: 'New Zealand' }),
  ]);
  expect(returnVisit(groups, 'one')).toBeUndefined();
  expect(returnVisit(groups, 'unknown')).toBeUndefined();
  expect(groups[0].items.map((v) => v.id)).toEqual(['two', 'one']);
});

test('return links choose the nearest month across year boundaries and break ties in journal order', () => {
  const groups = buildJourneys([
    stop('earliest', 'Milan', '2024-01'),
    stop('later', 'Milan', '2026-02'),
    stop('recent', 'Milan', '2025-12'),
    stop('from', 'Milan', '2026-01'),
  ]);
  expect(returnVisit(groups, 'from')?.id).toBe('later');
  expect(returnVisit(groups, 'earliest')?.id).toBe('recent');
  expect(returnVisit(groups, 'later')?.id).toBe('from');
});

const italy = () =>
  buildJourneys([
    stop('milan-new', 'Milan', '2026-11', { tripId: 'italy-2026' }),
    stop('venice-new', 'Venice', '2026-11', { tripId: 'italy-2026' }),
    stop('lazise', 'Lazise', '2026-10', { tripId: 'italy-2026' }),
    stop('venice-old', 'Venice', '2017-06', { tripId: 'june-2017' }),
    stop('verona', 'Verona', '2017-06', { tripId: 'june-2017' }),
    stop('milan-old', 'Milan', '2017-06', { tripId: 'june-2017' }),
  ]);

test('Milan and Venice retain the first-person paired date links', () => {
  const groups = italy();
  const [newer, older] = groups;
  expect(journeyMemory(groups, newer.id, '2026-12')).toMatchObject({
    cities: ['Milan', 'Venice'],
    destination: { id: 'milan-old' },
    prefix: 'I was in ',
    suffix: ', too.',
  });
  expect(journeyMemory(groups, older.id, '2026-12')).toMatchObject({
    cities: ['Milan', 'Venice'],
    destination: { id: 'milan-new' },
    prefix: 'I went back to ',
    suffix: '.',
  });
  expect(
    journeyMemory(groups, newer.id, '2026-12', 'venice-new', 'milan-new')
      ?.destination.id
  ).toBe('venice-old');
  expect(
    journeyMemory(groups, newer.id, '2026-12', 'lazise', 'venice-new')
      ?.destination.id
  ).toBe('venice-old');
  expect(
    journeyMemory(groups, newer.id, '2026-12', 'venice-old', 'lazise')
      ?.destination.id
  ).toBe('milan-old');
});

test('a subsequent visit to a shared city links to the closest chronological trip', () => {
  const groups = buildJourneys([
    stop('later', 'Venice', '2026-12'),
    ...italy().flatMap((g) => g.items.slice().reverse()),
  ]);
  const italyJourney = groups[1];
  expect(
    journeyMemory(groups, italyJourney.id, '2026-12', 'venice-new')?.destination
      .id
  ).toBe('later');
  expect(
    journeyMemory(groups, italyJourney.id, '2026-12')?.destination.id
  ).toBe('later');
});

test('future plans use future-safe memory wording', () => {
  const groups = italy();
  const [newer, older] = groups;
  expect(journeyMemory(groups, older.id, '2026-10')).toMatchObject({
    prefix: 'I plan to visit ',
    destination: { id: 'milan-new' },
    suffix: '.',
  });
  expect(journeyMemory(groups, newer.id, '2026-10')).toMatchObject({
    prefix: 'Another visit to ',
    destination: { id: 'milan-old' },
    suffix: '.',
  });
});

test('a date link lists only shared cities actually visited in that month', () => {
  const groups = buildJourneys([
    stop('milan-new', 'Milan', '2026-11', { tripId: 'return' }),
    stop('venice-new', 'Venice', '2026-11', { tripId: 'return' }),
    stop('venice-old', 'Venice', '2017-07', { tripId: 'first' }),
    stop('milan-old', 'Milan', '2017-06', { tripId: 'first' }),
  ]);
  expect(
    journeyMemory(groups, groups[0].id, '2026-12', 'milan-new')
  ).toMatchObject({
    cities: ['Milan'],
    destination: { id: 'milan-old', month: '2017-06' },
  });
  expect(
    journeyMemory(groups, groups[0].id, '2026-12', 'venice-new')
  ).toMatchObject({
    cities: ['Venice'],
    destination: { id: 'venice-old', month: '2017-07' },
  });
});

test('shared city wording describes only visits from the selected source month', () => {
  const groups = buildJourneys([
    stop('venice-source', 'Venice', '2026-12', { tripId: 'spanning' }),
    stop('milan-source', 'Milan', '2026-10', { tripId: 'spanning' }),
    stop('venice-target', 'Venice', '2026-11', { tripId: 'between' }),
    stop('milan-target', 'Milan', '2026-11', { tripId: 'between' }),
  ]);
  const source = groups[0];
  expect(
    journeyMemory(groups, source.id, '2026-11', 'milan-source')
  ).toMatchObject({
    cities: ['Milan'],
    destination: { id: 'milan-target' },
    prefix: 'I went back to ',
  });
  expect(
    journeyMemory(groups, source.id, '2026-11', 'venice-source')
  ).toMatchObject({
    cities: ['Venice'],
    destination: { id: 'venice-target' },
    prefix: 'Another visit to ',
  });
  expect(
    journeyMemory(groups, source.id, '2026-12', 'venice-source')
  ).toMatchObject({
    cities: ['Venice'],
    destination: { id: 'venice-target' },
    prefix: 'I was in ',
  });
});

test('a planned city in the same source journey is excluded from the past-tense memory', () => {
  const groups = buildJourneys([
    stop('venice-planned', 'Venice', '2026-12', { tripId: 'spanning' }),
    stop('milan-past', 'Milan', '2026-10', { tripId: 'spanning' }),
    stop('venice-old', 'Venice', '2026-09', { tripId: 'earlier' }),
    stop('milan-old', 'Milan', '2026-09', { tripId: 'earlier' }),
  ]);
  expect(
    journeyMemory(groups, groups[0].id, '2026-11', 'milan-past')
  ).toMatchObject({
    cities: ['Milan'],
    destination: { id: 'milan-old' },
    prefix: 'I was in ',
    suffix: ', too.',
  });
});
