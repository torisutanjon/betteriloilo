import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { find, pages, toEntries } from '../lib/search.ts';
import type { Place } from '../lib/search.ts';

// Synthetic codes: only the first 7 digits tie a barangay to its town.
const places: Place[] = [
  ['0990100000', 'Santa Barbara', 'municipality'],
  ['0990100001', 'Santa Barbara Norte', 'barangay'],
  ['0990200000', 'Carles', 'municipality'],
  ['0990200001', 'Poblacion', 'barangay'],
  ['0990300000', 'Dueñas', 'municipality'],
  ['0990300001', 'Poblacion', 'barangay'],
  ['0991000000', 'City of Iloilo', 'highly_urbanized_city'],
  ['0991000001', 'Bakhaw', 'barangay'],
  ['0990000000', 'Iloilo', 'province'],
];
const entries = toEntries(places);
const names = (query: string): string[] => find(entries, query).map((e) => e.name);

test('short forms and accents find the town first', () => {
  for (const query of ['Sta. Barbara', 'sta barbara', 'santa barbara'])
    assert.equal(names(query)[0], 'Santa Barbara', query);
  assert.equal(names('duenas')[0], 'Dueñas');
});

test('a barangay is found by its town, and ranks after the city', () => {
  assert.deepEqual(
    find(entries, 'poblacion carles').map((e) => e.detail),
    ['Barangay, Carles'],
  );
  const iloilo = names('iloilo city');
  assert.ok(iloilo.indexOf('City of Iloilo') < iloilo.indexOf('Bakhaw'), iloilo.join());
  assert.deepEqual(find(entries, '  '), []);
});

test('each entry says what to open', () => {
  const [barangay] = find(entries, 'poblacion carles');
  assert.equal(barangay.href, '/map/?place=0990200000&barangay=0990200001');
  assert.deepEqual(barangay.open, { place: '0990200000', barangay: '0990200001' });
  const by = (code: string): unknown => entries.find((e) => e.href.endsWith(code))?.open;
  assert.deepEqual(by('place=0990100000'), { place: '0990100000', barangay: null });
  assert.deepEqual(entries.at(-1)?.open, { place: null, barangay: null });
  assert.ok(pages.some((p) => p.href === '/budget/'));
  assert.ok(pages.every((p) => p.open === undefined));
});

const file = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the build exports every place for search', () => {
  const list = JSON.parse(file('.fixture-out/search.json')) as Place[];
  assert.deepEqual(
    list.map(([code]) => code).sort(),
    ['0990000000', '0990100000', '0990100001', '0990100002', '0990100003', '0991000000'],
  );
});

test('every exported page has the search form, and there is an icon', () => {
  for (const root of ['out', '.fixture-out'])
    for (const path of readdirSync(new URL(`../${root}`, import.meta.url), { recursive: true, encoding: 'utf8' })) {
      if (!path.endsWith('.html') || path.startsWith('data/public')) continue;
      const html = file(`${root}/${path}`);
      assert.match(html, /<form[^>]*action="\/places\/"/, path);
      assert.match(html, /<input[^>]*name="q"/, path);
    }
  assert.match(file('out/index.html'), /<link[^>]*rel="icon"/);
});
