import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { load } from './render.ts';

const { shown } = await load<typeof import('../app/typhoons/storms.tsx')>('../app/typhoons/storms.tsx');

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
const page = (path: string): string =>
  readFileSync(new URL(`../.fixture-out/${path}`, import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '')
    .replaceAll('&#x27;', "'")
    .replaceAll('&amp;', '&');

test('the page lists storms newest first, with the strongest wind inside the map area and the limits', () => {
  const html = page('typhoons/index.html');
  const table = /<tbody>[\s\S]*?<\/tbody>/.exec(html)?.[0] ?? '';
  const names = [...table.matchAll(/<td>(Not named|Synth\w+)<\/td><td>([^<]*)<\/td>/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(names, [
    ['Not named', '40 kt (74 km/h)'],
    ['Synthfar', '80 kt (148 km/h)'],
    ['Synthold', 'not recorded'],
  ]);
  for (const text of [
    /not a forecast, a warning/,
    /PAGASA/,
    /10-minute/,
    /not the lifetime peak/,
    /Older tracks are incomplete/,
    /provisional/,
    /centre line/,
    /reach much further/,
    /local names/,
    /Synthetic credit for typhoons/,
  ])
    assert.match(html, text);
});

test('a town place page counts the storm tracks near it and links to them', () => {
  const html = page('places/0990100000/index.html');
  assert.match(
    html,
    /2 recorded storm or typhoon tracks passed within 100 km since 1950\. Most recent: Not named, 2020-03-04\./,
  );
  assert.match(html, /href="\/typhoons\/\?place=0990100000"/);
  assert.doesNotMatch(page('places/0990100001/index.html'), /storm or typhoon/);
});

test('the About page credits earthquakes and typhoons', () => {
  const html = page('about/index.html');
  assert.match(html, /ANSS Comprehensive Earthquake Catalog/);
  assert.match(html, /doi:10\.25921\/82ty-9e16/);
});

test('storms are filtered by the distance to their line and by Manila year', () => {
  const storm = (sid: string, date: string, line: [number, number][]): any => ({ sid, date, line });
  const storms = [
    storm('a', '1950-06-01T00:00:00Z', [[121, 10.75], [124, 10.75]]),
    // 2000 in Manila.
    storm('b', '1999-12-31T20:00:00Z', [[124, 12.9], [124.4, 12.9]]),
  ];
  const ids = (town: { at: [number, number] } | undefined, until: number): string[] =>
    shown(storms, { town, until }).map((s) => s.sid);
  assert.deepEqual(ids(undefined, 2026), ['b', 'a']);
  assert.deepEqual(ids(undefined, 1999), ['a']);
  assert.deepEqual(ids({ at: [122.45, 10.75] }, 2026), ['a']);
});
