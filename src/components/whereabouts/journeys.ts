import type { Visit } from './places';

export interface Journey {
  id: string;
  items: Visit[];
  countries: string[];
  firstMonth: string;
  lastMonth: string;
  defaultId: string;
}

export function buildJourneys(visits: readonly Visit[]): Journey[] {
  const newestFirst = [...visits].sort((a, b) =>
    b.month.localeCompare(a.month)
  );
  const chapters = new Map<string, Visit[]>();
  for (const visit of newestFirst) {
    const id = visit.tripId
      ? `trip:${visit.tripId}`
      : `month:${visit.month}|${visit.country}`;
    const group = chapters.get(id);
    if (group) group.push(visit);
    else chapters.set(id, [visit]);
  }
  return [...chapters].map(([id, records]) => {
    const residence = records.find((visit) => visit.isResidence);
    const items = residence
      ? visits.filter((visit) => records.includes(visit))
      : [...records].reverse();
    return {
      id,
      items,
      countries: [...new Set(items.map((visit) => visit.country))],
      firstMonth: records[records.length - 1].month,
      lastMonth: records[0].month,
      defaultId: residence?.id ?? items[0].id,
    };
  });
}

const samePlace = (a: Visit, b: Visit) =>
  a.city === b.city && a.country === b.country;

function monthIndex(month: string) {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5));
}

function monthDistance(a: Visit, b: Visit) {
  return Math.abs(monthIndex(a.month) - monthIndex(b.month));
}

export function returnVisit(
  groups: readonly Journey[],
  visitId: string
): Visit | undefined {
  const journey = groups.find((group) =>
    group.items.some((v) => v.id === visitId)
  );
  const visit = journey?.items.find((v) => v.id === visitId);
  if (!visit) return undefined;
  let closest: Visit | undefined;
  for (const group of groups) {
    if (group === journey) continue;
    for (const candidate of group.items) {
      if (
        samePlace(visit, candidate) &&
        (!closest ||
          monthDistance(visit, candidate) < monthDistance(visit, closest))
      ) {
        closest = candidate;
      }
    }
  }
  return closest;
}

interface JourneyMemory {
  cities: string[];
  destination: Visit;
  prefix: string;
  suffix: string;
}

/** A date link takes the reader to the selected or most relevant shared stop. */
export function journeyMemory(
  groups: readonly Journey[],
  journeyId: string,
  currentMonth: string,
  selectedId?: string,
  rememberedId?: string
): JourneyMemory | undefined {
  const group = groups.find((g) => g.id === journeyId);
  if (!group) return undefined;
  const matches = group.items.flatMap((visit) => {
    const destination = returnVisit(groups, visit.id);
    if (!destination) return [];
    const otherIndex = groups.findIndex((g) => g.items.includes(destination));
    return [{ visit, destination, otherIndex }];
  });
  const preferredMilan = (match: (typeof matches)[number]) =>
    match.visit.city === 'Milan' &&
    ((journeyId === 'trip:italy-2026' &&
      groups[match.otherIndex].id === 'trip:june-2017') ||
      (journeyId === 'trip:june-2017' &&
        groups[match.otherIndex].id === 'trip:italy-2026'));
  // The original Milan/Venice pair shares a month. Prefer Milan there when
  // both stops are equally close; subsequent returns use chronological proximity.
  matches.sort(
    (a, b) =>
      monthDistance(a.visit, a.destination) -
        monthDistance(b.visit, b.destination) ||
      a.otherIndex - b.otherIndex ||
      Number(preferredMilan(b)) - Number(preferredMilan(a))
  );
  const match =
    matches.find(({ visit }) => visit.id === selectedId) ??
    matches.find(({ visit }) => visit.id === rememberedId) ??
    matches[0];
  if (!match) return undefined;
  const { visit, destination, otherIndex } = match;
  const other = groups[otherIndex];
  const cities = [
    ...new Set(
      group.items
        .filter(
          (v) =>
            v.month === visit.month &&
            other.items.some(
              (w) => w.month === destination.month && samePlace(v, w)
            )
        )
        .map((v) => v.city)
    ),
  ].sort();
  if (destination.month > currentMonth) {
    return { cities, destination, prefix: 'I plan to visit ', suffix: '.' };
  }
  if (visit.month > currentMonth) {
    return { cities, destination, prefix: 'Another visit to ', suffix: '.' };
  }
  return visit.month >= destination.month
    ? { cities, destination, prefix: 'I was in ', suffix: ', too.' }
    : { cities, destination, prefix: 'I went back to ', suffix: '.' };
}
