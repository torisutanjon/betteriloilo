import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { load } from './render.ts';

const { shown } = await load<typeof import('../app/earthquakes/quakes.tsx')>('../app/earthquakes/quakes.tsx');

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
const page = (path: string): string =>
  readFileSync(new URL(`../.fixture-out/${path}`, import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '')
    .replaceAll('&#x27;', "'")
    .replaceAll('&amp;', '&');

test('the page lists magnitude 5 and more by default, newest first, with USGS links', () => {
  const html = page('earthquakes/index.html');
  const table = /<tbody>[\s\S]*?<\/tbody>/.exec(html)?.[0] ?? '';
  const ids = [...table.matchAll(/earthquakes\/eventpage\/([a-z0-9]+)/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['synthnear', 'synthfar', 'synthold']);
  assert.ok(table.includes('not stated'));
  assert.ok(table.includes('Synthetic, comma place'));
  for (const text of [
    /not a forecast, a warning/,
    /PHIVOLCS/,
    /Old records are incomplete/,
    /not strictly comparable/,
    /assumed values/,
    /not to a fault/,
    /many kilometres/,
    /circle's size/,
    /Only Iloilo's land is drawn/,
    /Synthetic credit for earthquakes/,
    /ISC-GEM: CC BY-SA 3\.0/,
  ])
    assert.match(html, text);
});

test('a town place page counts the earthquakes near it and links to them', () => {
  const html = page('places/0990100000/index.html');
  assert.match(
    html,
    /2 recorded earthquakes of magnitude 5 or more had an epicentre within 100 km since 1950\. Strongest: M5\.5, 2020-03-04\./,
  );
  assert.match(html, /href="\/earthquakes\/\?place=0990100000"/);
  assert.doesNotMatch(page('places/0990100001/index.html'), /epicentre/);
});

test('events are filtered by town distance, Manila year and magnitude', () => {
  const event = (id: string, time: string, mag: number, at: [number, number]): any => ({ id, time, mag, at });
  const events = [
    event('a', '1950-06-01T00:00:00.000Z', 6, [122.45, 10.75]),
    // 2000 in Manila.
    event('b', '1999-12-31T20:00:00.000Z', 5, [124.4, 12.9]),
    event('c', '2010-06-01T00:00:00.000Z', 4.6, [122.45, 11.6]),
  ];
  const ids = (town: { at: [number, number] } | undefined, until: number, min: number): string[] =>
    shown(events, { town, until, min }).map((e) => e.id);
  assert.deepEqual(ids(undefined, 2026, 4.5), ['c', 'b', 'a']);
  assert.deepEqual(ids(undefined, 1999, 4.5), ['a']);
  assert.deepEqual(ids(undefined, 2026, 5), ['b', 'a']);
  assert.deepEqual(ids({ at: [122.45, 10.75] }, 2026, 4.5), ['c', 'a']);
});
