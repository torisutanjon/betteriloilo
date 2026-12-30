import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { find, pages, paginate, placeTopics, rank, rememberResults, resultsFor, searchHref, toEntries } from '../lib/search.ts';
import type { Place, Topic } from '../lib/search.ts';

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
      assert.match(html, /<form[^>]*action="\/search\/"/, path);
      assert.match(html, /<input[^>]*name="q"/, path);
    }
  assert.match(file('out/index.html'), /<link[^>]*rel="icon"/);
});

const topic = (name: string, rest: Partial<Topic> = {}): Topic => ({ name, detail: '', href: `/${name}/`, ...rest });
const ranked = (topics: Topic[], query: string): string[] => rank(topics, query).map((t) => t.name);

test('a name hit beats a title hit, which beats a text hit', () => {
  const topics = [
    topic('c', { text: 'irrigation' }),
    topic('b', { detail: 'Irrigation projects' }),
    topic('irrigation'),
  ];
  assert.deepEqual(ranked(topics, 'irrigation'), ['irrigation', 'b', 'c']);
});

test('a query finds both the town and the hazards page', () => {
  const hazards = topic('Hazards', { detail: 'Hazard maps of Iloilo', also: 'floods baha' });
  // A barangay of the town under its own name: matched only by its title.
  const own: Place = ['0990100002', 'Agutayan', 'barangay'];
  const all = [hazards, ...placeTopics([...places, own]), topic('Budget', { detail: 'National budget' })];
  const found = rank(all, 'floods in santa barbara');
  assert.equal(found[0]?.href, '/places/0990100000/');
  const at = (href: string): number => found.findIndex((t) => t.href === href);
  assert.ok(at(hazards.href) >= 0);
  assert.ok(at(hazards.href) < at('/places/0990100002/'));
});

test('words match by their start, plurals included, stop words ignored', () => {
  assert.deepEqual(ranked([topic('a', { text: 'church' })], 'churches'), ['a']);
  assert.deepEqual(ranked([topic('a', { text: 'department' })], 'art'), []);
  const town = placeTopics([
    ['0990100001', 'Santa Barbara', 'barangay'],
    ['0990100000', 'Santa Barbara', 'municipality'],
  ]);
  assert.equal(rank(town, 'Sta. Barbara')[0]?.href, '/places/0990100000/');
  assert.doesNotThrow(() => rank(town, 'the'));
  assert.deepEqual(rank(town, ''), []);
});

test('results come five to a page', () => {
  const all = Array.from({ length: 11 }, (_, i) => i);
  assert.deepEqual(paginate(all, '3'), { items: [10], page: 3, pages: 3 });
  assert.equal(paginate(all, null).page, 1);
  assert.equal(paginate(all, '0').page, 1);
  assert.equal(paginate(all, 'abc').page, 1);
  assert.equal(paginate(all, '99').page, 3);
  assert.deepEqual(paginate([], '2'), { items: [], page: 1, pages: 1 });
  const url = new URL(searchHref('a & b', 2), 'https://example.org');
  assert.equal(url.pathname, '/search/');
  assert.deepEqual([url.searchParams.get('q'), url.searchParams.get('page')], ['a & b', '2']);
  assert.equal(searchHref('a'), '/search/?q=a');
});

test('the build exports a topic for every page', () => {
  const topics = JSON.parse(file('.fixture-out/topics.json')) as Topic[];
  for (const { href } of topics) assert.ok(file(`.fixture-out${href}index.html`), href);
  assert.equal(rank(topics, 'Synthetic Highway')[0]?.href, '/transport/');
  assert.equal(rank(topics, 'hospital')[0]?.href, '/facilities/');
});

test('a page opened from the results remembers them', () => {
  const stored = new Map<string, string>();
  const stub = { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => stored.set(k, v) };
  Object.defineProperty(globalThis, 'sessionStorage', { value: stub, configurable: true });
  rememberResults('/map/?place=1', '/search/?q=a');
  assert.equal(resultsFor('/map/'), '/search/?q=a');
  assert.equal(resultsFor('/map'), '/search/?q=a');
  assert.equal(resultsFor('/budget/'), null);
  const fail = (): never => {
    throw new Error('blocked');
  };
  Object.defineProperty(globalThis, 'sessionStorage', { value: { getItem: fail, setItem: fail }, configurable: true });
  assert.doesNotThrow(() => rememberResults('/map/', '/search/?q=a'));
  assert.equal(resultsFor('/map/'), null);
});
