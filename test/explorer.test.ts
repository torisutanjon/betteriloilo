import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseState, toQuery } from '../lib/explorer.ts';
import { unitShapes } from '../lib/places.ts';

const places = ['0990100000', '0991000000'];
const years = ['2025', '2026'];

test('parseState keeps known values and drops the rest', () => {
  assert.deepEqual(parseState('?layers=roads,records,nope,roads&year=2025&place=0990100000', places, years), {
    layers: ['records', 'roads'],
    year: '2025',
    place: '0990100000',
  });
  const empty = { layers: [], year: null, place: null };
  assert.deepEqual(parseState('?layers=<script>&year=1999&place=../x&__proto__=1', places, years), empty);
  assert.deepEqual(parseState('?year=all', places, years), empty);
  assert.deepEqual(parseState('', places, years), empty);
});

test('parseState allows at most one hazard', () => {
  assert.deepEqual(parseState('?layers=storm-surge-ssa4,landslide,flood-100yr', places, years).layers, ['flood-100yr']);
});

test('toQuery is stable and empty for an empty state', () => {
  assert.equal(toQuery({ layers: [], year: null, place: null }), '');
  const query = toQuery({ layers: ['roads', 'records'], year: '2025', place: '0991000000' });
  assert.equal(query, '?layers=records,roads&year=2025&place=0991000000');
  assert.equal(toQuery(parseState(query, places, years)), query);
});

test('unitShapes gives bounds by name and the outer ring of every polygon', () => {
  const ring = (x: number): [number, number][] => [
    [x, 10],
    [x + 1, 10],
    [x + 1, 11],
    [x, 10],
  ];
  const { units, holes } = unitShapes([
    {
      type: 'Feature',
      properties: { psgc: '0990100000', name: 'B', type: 'municipality' },
      geometry: { type: 'MultiPolygon', coordinates: [[ring(122)], [ring(124)]] },
    },
    {
      type: 'Feature',
      properties: { psgc: '0991000000', name: 'A', type: 'highly_urbanized_city' },
      geometry: { type: 'Polygon', coordinates: [ring(121)] },
    },
  ]);
  assert.deepEqual(units, [
    { psgc: '0991000000', name: 'A', bounds: [121, 10, 122, 11] },
    { psgc: '0990100000', name: 'B', bounds: [122, 10, 125, 11] },
  ]);
  assert.equal(holes.length, 3);
});

test('the map page credits its sources and says what is not on the map', () => {
  const html = readFileSync(new URL('../.fixture-out/map/index.html', import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');
  for (const text of [/OpenStreetMap contributors/, /Project NOAH/, /ODbL 1\.0/, /not on the map/i]) assert.match(html, text);
  for (const href of ['/budget/', '/agriculture/'])
    assert.match(html.split(/<\/nav>/)[1] ?? '', new RegExp(`href="${href}"`));
});
