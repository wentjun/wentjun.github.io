import { expect, test } from '@playwright/test';
import { buildJourneys } from '../src/components/whereabouts/journeys';
import {
  currentLocation,
  type Visit,
  visits,
} from '../src/components/whereabouts/places';
import { layoutJourney } from '../src/components/whereabouts/travel-camera';

const groups = buildJourneys(visits);
function lookup(id: string) {
  const place = visits.find((v) => v.id === id);
  const group = groups.find((g) => g.items.some((v) => v.id === id));
  if (!place || !group) throw new Error(id);
  return { place, group };
}
test('uses the approved home framing on desktop and phone', () => {
  for (const compact of [true, false]) {
    const view = layoutJourney(
      420,
      310,
      compact,
      currentLocation,
      undefined,
      undefined
    );
    expect(view.goal.x).toBeCloseTo(420 * (compact ? 0.5 : 0.54));
    expect(view.goal.y).toBeCloseTo(310 * (compact ? 0.55 : 0.49));
    expect(view.cam.zy).toBeCloseTo(310 / 2.42);
  }
});
test('frames paired journeys together, keeping a single pin per city and an exact repeat date', () => {
  const a = lookup('milan-2026-11'),
    b = lookup('milan-2017-06');
  const view = layoutJourney(390, 300, true, a.place, a.group, b.group);
  const repeat = layoutJourney(390, 300, true, b.place, b.group, a.group, view);
  expect(repeat.scene).toBe(view.scene);
  expect(repeat.cam).toBe(view.cam);
  expect(repeat.repeat).toBe(true);
  expect(
    repeat.pins.filter((p) => p.site.city === 'Milan').map((p) => p.site)
  ).toEqual([b.place]);
  for (const place of [...a.group.items, ...b.group.items]) {
    const pin = view.pins.find(
      (p) => p.site.city === place.city && p.site.country === place.country
    );
    expect(pin?.x).toBeGreaterThan(0);
    expect(pin?.x).toBeLessThan(390);
    expect(pin?.y).toBeGreaterThan(45);
    expect(pin?.y).toBeLessThan(300);
  }
});
test('repeated Auckland stops keep the same camera and ring', () => {
  // Keep this case independent of whether the journal lists a return flight.
  const place: Visit = {
    id: 'arrival',
    city: 'Auckland',
    country: 'New Zealand',
    latitude: -36.85,
    longitude: 174.76,
    month: '2024-10',
    tripId: 'nz',
  };
  const departure = { ...place, id: 'departure', month: '2024-11' };
  const [group] = buildJourneys([departure, place]);
  const view = layoutJourney(510, 345, false, place, group, undefined);
  const other = layoutJourney(
    510,
    345,
    false,
    departure,
    group,
    undefined,
    view
  );
  expect(other.cam).toBe(view.cam);
  expect(other.goal.x).toEqual(view.goal.x);
  expect(other.goal.y).toEqual(view.goal.y);
});
test('centres dateline crossings on the short arc and handles coincident polar points', () => {
  const a: Visit = { ...visits[0], longitude: 179, latitude: 10 };
  const b: Visit = { ...visits[1], longitude: -179, latitude: 10 };
  for (const polar of [false, true]) {
    if (polar) {
      a.longitude = b.longitude;
      a.latitude = b.latitude = 90;
    }
    const [group] = buildJourneys(
      [a, b].map((v) => ({ ...v, tripId: 'fixture' }))
    );
    const first = layoutJourney(390, 300, true, a, group, undefined);
    const second = layoutJourney(390, 300, true, b, group, undefined, first);
    for (const { cam, goal } of [first, second]) {
      expect(cam.zy).toBeGreaterThan(100);
      expect(goal.x).toBeGreaterThan(0);
      expect(goal.x).toBeLessThan(390);
      expect(goal.y).toBeCloseTo(165);
    }
  }
});
