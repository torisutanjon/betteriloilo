import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
const page = (path: string): string =>
  readFileSync(new URL(`../.fixture-out/${path}`, import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');

const notes = [
  /volunteer-mapped/i,
  /not an official list/,
  /not evidence that there is none/,
  /low count may mean unmapped/,
  /Not for emergencies/,
  /No evacuation centres are shown: ask your city or municipal government \(LGU\)/,
  /ODbL 1\.0/,
  /href="https:\/\/www\.openstreetmap\.org\/copyright"/,
  /Synthetic credit for facilities/,
];
const dots = (html: string): number[] =>
  [...html.matchAll(/<path[^>]*class="dots"[^>]*>/g)].map((m) => m[0].match(/h\.01/g)?.length ?? 0);

test('the facilities page maps every category and counts them per town', () => {
  const html = page('facilities/index.html');
  // Schools, health, police: the fixture has no fire station.
  assert.deepEqual(dots(html), [22, 1, 1]);
  for (const legend of ['Schools: 22', 'Health facilities: 1', 'Police stations: 1', 'Fire stations: 0'])
    assert.ok(html.includes(legend), legend);
  assert.match(html, /<a[^>]*href="\/facilities\/0990100000\/"[^>]*>Synthetic Municipality<\/a>: 23 facilities</);
  assert.match(html, /<a[^>]*href="\/facilities\/0991000000\/"[^>]*>Synthetic City<\/a>: 1 facility</);
  for (const text of notes) assert.match(html, text);
});

test('a town page maps and lists its facilities, all readable without JavaScript', () => {
  const html = page('facilities/0990100000/index.html');
  assert.match(html, /<h1[^>]*>Facilities: Synthetic Municipality<\/h1>/);
  assert.deepEqual(dots(html), [22, 1]);
  assert.equal(html.match(/href="https:\/\/www\.openstreetmap\.org\/node\/\d+"/g)?.length, 23);
  assert.doesNotMatch(html, /<li[^>]*hidden/);
  assert.match(html, /<select[\s\S]*?<option[^>]*>police<\/option>/);
  assert.match(html, /<input[^>]*type="search"/);
  assert.match(html, /Showing 23 of 23 facilities/);
  assert.match(html, /href="\/places\/0990100000\/"/);
  assert.doesNotMatch(html, /Synthetic hospital/);
  for (const text of notes) assert.match(html, text);
});

test('town place pages and the home navigation link to facilities', () => {
  assert.match(page('places/0990100000/index.html'), /href="\/facilities\/0990100000\/"/);
  assert.doesNotMatch(page('places/0990100001/index.html'), /href="\/facilities\/0/);
  assert.match(page('index.html'), /<nav\b[\s\S]*href="\/facilities\/"[\s\S]*<\/nav>/);
});
