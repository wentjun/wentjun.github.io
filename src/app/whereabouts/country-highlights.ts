import travel from '../../../content/travel.json';
import atlas from '../../data/country-atlas.json';

// This module belongs to the server page. Only the selected shapes reach the browser.
const normalize = (name: string) => name.trim().toLocaleLowerCase('en');
const names = new Map(
  Object.keys(atlas.shapes).map((name) => [normalize(name), name])
);
for (const [alias, country] of Object.entries(atlas.aliases)) {
  const canonical = names.get(normalize(country));
  if (canonical) names.set(normalize(alias), canonical);
}

function invalid(message: string): never {
  throw new Error(`content/travel.json: ${message}`);
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const placeFields = ['id', 'city', 'country', 'latitude', 'longitude'];
const visitFields = [...placeFields, 'month', 'note', 'tripId', 'isResidence'];

function validateFields(
  entry: Record<string, unknown>,
  allowed: string[],
  label: string
) {
  for (const field of Object.keys(entry)) {
    if (!allowed.includes(field)) invalid(`${label}.${field} is not allowed.`);
  }
}

export function getCountryNames(
  record: unknown = travel
): Record<string, string> {
  if (!object(record) || !Array.isArray(record.visits)) {
    invalid('expected currentLocation and a visits array.');
  }
  validateFields(record, ['currentLocation', 'visits', '$schema'], 'record');
  if ('$schema' in record && typeof record.$schema !== 'string') {
    invalid('$schema must be text.');
  }
  const countries: Record<string, string> = {};
  const ids = new Set<string>();
  const entries = [record.currentLocation, ...record.visits];
  for (const [index, entry] of entries.entries()) {
    const label = index === 0 ? 'currentLocation' : `visits[${index - 1}]`;
    if (!object(entry)) invalid(`${label} must be an object.`);
    validateFields(entry, index === 0 ? placeFields : visitFields, label);
    for (const field of ['id', 'city', 'country']) {
      if (typeof entry[field] !== 'string' || !entry[field].trim()) {
        invalid(`${label}.${field} must be a non-empty string.`);
      }
    }
    const id = entry.id as string;
    const country = entry.country as string;
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) {
      invalid(`${label}.id must use lowercase letters, numbers, and hyphens.`);
    }
    if (ids.has(id))
      invalid(`${label}.id duplicates "${id}". Give each visit its own ID.`);
    ids.add(id);
    for (const [field, limit] of [
      ['latitude', 90],
      ['longitude', 180],
    ] as const) {
      const value = entry[field];
      if (
        typeof value !== 'number' ||
        !Number.isFinite(value) ||
        Math.abs(value) > limit
      ) {
        invalid(
          `${label}.${field} must be a number between -${limit} and ${limit}.`
        );
      }
    }
    if (index > 0) {
      if (
        typeof entry.month !== 'string' ||
        !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(entry.month)
      ) {
        invalid(`${label}.month must be YYYY-MM, for example "2026-05".`);
      }
      if (entry.note !== undefined && typeof entry.note !== 'string') {
        invalid(`${label}.note must be text.`);
      }
      if (
        'tripId' in entry &&
        (typeof entry.tripId !== 'string' ||
          !/^[a-z0-9][a-z0-9-]*$/.test(entry.tripId))
      ) {
        invalid(
          `${label}.tripId must use lowercase letters, numbers, and hyphens.`
        );
      }
      if ('isResidence' in entry && typeof entry.isResidence !== 'boolean') {
        invalid(`${label}.isResidence must be a boolean.`);
      }
    }
    const canonical = names.get(normalize(country));
    if (!canonical)
      invalid(
        `${label}.country "${country}" is not recognized. Choose a name from content/travel.schema.json.`
      );
    countries[country] = canonical;
  }
  return countries;
}

export function getCountryHighlights(
  record: unknown = travel
): Record<string, string> {
  const shapes: Record<string, string> = atlas.shapes;
  return Object.fromEntries(
    Object.entries(getCountryNames(record)).map(([country, name]) => [
      country,
      shapes[name],
    ])
  );
}
