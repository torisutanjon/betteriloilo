import assert from 'node:assert/strict';
import test from 'node:test';
import { km } from '../lib/region.ts';
import { earthquakes } from '../pipeline/adapters/earthquakes.ts';
import { checkUrl } from '../pipeline/fetch.ts';
import { allow } from '../pipeline/sources.ts';
import type { Raw } from '../pipeline/types.ts';

// Synthetic rows, shaped like the ComCat CSV.
const COLUMNS = ['time', 'latitude', 'longitude', 'depth', 'mag', 'magType', 'net', 'id', 'updated', 'place', 'type', 'magError'];
const row = (extra: Record<string, string> = {}): Record<string, string> => ({
  time: '2000-01-02T03:04:05.000Z',
  latitude: '10.5',
  longitude: '122.5',
  depth: '33',
  mag: '5.1',
  magType: 'mb',
  net: 'us',
  id: 'us1',
  updated: '2020-01-01T00:00:00.000Z',
  place: 'Synthetic place',
  type: 'earthquake',
  magError: '0.1',
  ...extra,
});
const csv = (rows: Record<string, string>[], columns = COLUMNS): string =>
  [columns, ...rows.map((r) => columns.map((c) => r[c]))]
    .map((cells) => cells.map((c) => (c.includes(',') ? `"${c}"` : c)).join(','))
    .join('\n');
const textOf = (body: string): string => {
  const rows = earthquakes.parse([{ body: Buffer.from(body) } as Raw]);
  const { layers } = earthquakes.normalize(rows, [{ id: 'snap' }] as never);
  assert.equal(layers?.[0].name, 'earthquakes');
  return String(layers[0].text);
};
const featuresOf = (rows: Record<string, string>[]): { properties: any; geometry: any }[] =>
  JSON.parse(textOf(csv(rows))).features;

test('the CSV query is allowed, and the count query is not', () => {
  const [{ url }] = earthquakes.discover();
  assert.equal(checkUrl(url, allow).intervalMs, 1000);
  assert.throws(() => checkUrl('https://earthquake.usgs.gov/fdsnws/event/1/count', allow));
});

test('rows are sorted by time then id, with points and catalogue', () => {
  const features = featuresOf([
    row({ id: 'b', time: '2001-01-01T00:00:00.000Z' }),
    row({ id: 'c' }),
    row({ id: 'a', time: '2001-01-01T00:00:00.000Z', net: 'iscgemsup', magError: '', place: 'Panay, Synthetic' }),
  ]);
  assert.deepEqual(features.map((f) => f.properties.id), ['c', 'a', 'b']);
  assert.deepEqual(features[0].geometry, { type: 'Point', coordinates: [122.5, 10.5] });
  assert.equal(features[1].properties.magError, null);
  assert.equal(features[1].properties.catalogue, 'ISC-GEM');
  assert.equal(features[1].properties.place, 'Panay, Synthetic');
  assert.equal(features[2].properties.catalogue, 'USGS');
});

test('a bad file is refused', () => {
  assert.throws(() => textOf(csv([row()], COLUMNS.filter((c) => c !== 'mag'))), /missing CSV column: mag/);
  assert.throws(() => featuresOf([row(), row()]), /duplicate/);
  const bad: Record<string, string>[] = [
    { type: 'quarry blast' },
    { latitude: '13.1' },
    { longitude: '120.9' },
    { mag: '4.4' },
    { time: '2026-12-01T00:00:00.000Z' },
    { mag: '' },
    { mag: 'x' },
    { depth: '' },
    { depth: 'x' },
    { latitude: '' },
    { longitude: 'x' },
  ];
  for (const extra of bad) assert.throws(() => featuresOf([row(extra)]), JSON.stringify(extra));
});

test('an upstream edit that changes only "updated" leaves the layer as it was', () => {
  assert.equal(textOf(csv([row()])), textOf(csv([row({ updated: '2026-01-01T00:00:00.000Z' })])));
});

test('one degree of latitude is about 111.2 km', () => {
  assert.ok(Math.abs(km([122, 10], [122, 11]) - 111.2) < 0.1);
});
