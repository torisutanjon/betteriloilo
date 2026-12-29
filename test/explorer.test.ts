import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseState, toQuery } from '../lib/explorer.ts';
import { unitShapes } from '../lib/places.ts';

const places = ['0990100000', '0991000000'];
const empty = { layers: [], year: '2026', place: null, metric: 'money', barangay: null } as const;

test('parseState keeps known values and drops the rest', () => {
  assert.deepEqual(parseState('?layers=roads,records,nope,roads&year=2025&place=0990100000', places), {
    ...empty,
    layers: ['roads'],
    year: '2025',
    place: '0990100000',
  });
  assert.deepEqual(parseState('?layers=<script>&year=1999&metric=x&place=../x&__proto__=1', places), empty);
  assert.equal(parseState('?year=all', places).year, 'all');
  assert.deepEqual(parseState('', places), empty);
});

test('parseState keeps only a barangay of the chosen town', () => {
  const at = (query: string): string | null => parseState(query, places).barangay;
  assert.equal(at('?place=0990100000&barangay=0990100002'), '0990100002');
  assert.equal(at('?barangay=0990100002'), null);
  for (const bad of ['0991000001', '0990100000', '09901000021', '0990100x02'])
    assert.equal(at(`?place=0990100000&barangay=${bad}`), null, bad);
});

test('parseState allows at most one hazard', () => {
  assert.deepEqual(parseState('?layers=storm-surge-ssa4,landslide,flood-100yr', places).layers, ['flood-100yr']);
});

test('toQuery is stable, omits the defaults and round-trips every field', () => {
  assert.equal(toQuery({ ...empty, layers: [] }), '');
  const state = {
    layers: ['roads' as const, 'culture' as const],
    year: 'all',
    place: '0990100000',
    metric: 'lines' as const,
    barangay: '0990100002',
  };
  const query = toQuery(state);
  assert.equal(query, '?layers=culture,roads&place=0990100000&barangay=0990100002&metric=lines&year=all');
  assert.deepEqual(parseState(query, places), { ...state, layers: ['culture', 'roads'] });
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

const mapPage = (): string =>
  readFileSync(new URL('../.fixture-out/map/index.html', import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');

test('the map page credits its sources and says what is not on the map', () => {
  const html = mapPage();
  for (const text of [/OpenStreetMap contributors/, /Project NOAH/, /ODbL 1\.0/, /BetterGov\.ph Budget API/, /not on the map/i])
    assert.match(html, text);
  for (const href of ['/budget/', '/agriculture/'])
    assert.match(html.split(/<\/nav>/)[1] ?? '', new RegExp(`href="${href}"`));
});

test('without a script the map page links every unit, has one h1 and no peso figure', () => {
  const html = mapPage();
  for (const code of ['0990100000', '0991000000']) assert.ok(html.includes(`href="/places/${code}/"`), code);
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1);
  assert.doesNotMatch(html, /₱/);
});
