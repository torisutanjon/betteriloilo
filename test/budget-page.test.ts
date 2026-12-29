import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { peso } from '../lib/format.ts';

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
const page = (path: string): string =>
  readFileSync(new URL(`../.fixture-out/${path}`, import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '')
    .replaceAll('&#x27;', "'")
    .replaceAll('&amp;', '&');

const rows = (html: string): string[] => /<tbody>([\s\S]*)<\/tbody>/.exec(html)?.[1].split('</tr>').filter(Boolean) ?? [];
const row = (html: string, title: string): string => {
  const found = rows(html).find((r) => r.includes(title));
  assert.ok(found, title);
  return found;
};

const PROPOSED = [
  "Proposed: President's budget (NEP)",
  'Proposed: House bill, third reading',
  'Proposed: Senate version, committee report',
  'Proposed: bicameral report, ratified by Congress, not shown as enacted',
];
const attribution = ['BetterGov.ph Budget API', 'CC BY 4.0'];

test('centavos are shown as Philippine pesos', () => {
  assert.equal(peso(123456789), '₱1,234,567.89');
  assert.equal(peso(0), '₱0.00');
});

test('the budget index lists each year with its stage, without adding stages', () => {
  const html = page('budget/index.html');
  for (const year of ['2026', '2027']) assert.match(html, new RegExp(`<a[^>]*href="/budget/${year}/"`), year);
  for (const text of ['Enacted: General Appropriations Act', ...PROPOSED, ...attribution]) assert.ok(html.includes(text), text);
  assert.match(html, /do not add/i);
  // <main> only: the header menu names its groups with aria-labelledby too.
  const ids = [...html.slice(html.indexOf('<main')).matchAll(/aria-labelledby="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, 2, 'one provenance per dataset');
});

test('an enacted year shows no proposal wording, with source links', () => {
  const html = page('budget/2026/index.html');
  assert.match(html, /<h1[^>]*>[^<]*2026/);
  assert.ok(html.includes('Enacted: General Appropriations Act'));
  assert.doesNotMatch(html, /Proposed/);
  assert.equal(rows(html).length, 3);
  const api = 'href="https://example.org/api/gaa?q=Iloilo&limit=500"';
  const province = row(html, 'Synthetic enacted road');
  for (const text of ['Iloilo Province', 'covers 2 lines', api, '₱1,000.00']) assert.ok(province.includes(text), text);
  assert.ok(row(html, 'Synthetic enacted hall').includes('City of Iloilo'));
  const none = row(html, 'Synthetic enacted program');
  assert.ok(none.includes('Not assigned'));
  assert.ok(!none.includes('Iloilo Province'));
  for (const text of [...attribution, 'role="status"', '<noscript>', 'tabindex="0"']) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /<tfoot/);
});

test('a proposed year shows every stage, never as enacted', () => {
  const html = page('budget/2027/index.html');
  assert.doesNotMatch(html, /Enacted/);
  for (const text of [...PROPOSED, ...attribution]) assert.ok(html.includes(text), text);
  assert.equal(rows(html).length, 3);
  const province = row(html, 'Synthetic proposed bridge');
  for (const text of ['Iloilo Province', 'Not in this version', 'href="https://example.org/nep.pdf#page=1"', '₱5,000.00', 'Expense class: PS'])
    assert.ok(province.includes(text), text);
  assert.ok(!province.includes('City of Iloilo'));
  assert.ok(row(html, 'Synthetic proposed school').includes('City of Iloilo'));
  assert.ok(row(html, 'Synthetic proposed clinic').includes('Not assigned'));
});

test('the navigation links to the budget', () => {
  assert.match(page('index.html'), /<nav\b[\s\S]*href="\/budget\/"[\s\S]*<\/nav>/);
});

test('filtering defers the budget rows so the control paints first', () => {
  // 1,000+ rows: updating them inside the keystroke missed the 200 ms INP target (docs/verification/).
  const source = readFileSync(new URL('../app/budget/[year]/filter.tsx', import.meta.url), 'utf8');
  assert.match(source, /useDeferredValue\(query\)/);
  assert.match(source, /useDeferredValue\(area\)/);
});

test('a year page gives no total and says where lines are added up', () => {
  const html = page('budget/2026/index.html');
  assert.ok(html.includes('No total is given on this page. The lines are not a sum of what Iloilo receives.'));
  assert.ok(html.includes('Town and city pages add up enacted lines, 2022 to 2026.'));
});

test('the budget index graphs lines per year, enacted apart from proposed, linked', () => {
  const html = page('budget/index.html');
  assert.ok(html.includes('Number of lines, not pesos. Years are not comparable.'));
  for (const [year, label, n] of [['2027', 'proposed', 3], ['2026', 'enacted', 3], ['2025', 'enacted', 5]])
    assert.match(html, new RegExp(`<a[^>]*href="/budget/${year}/"[^>]*>${year}, ${label}</a>: ${n} lines<`));
  assert.doesNotMatch(html, /₱/);
});

test('a year page graphs lines per area, and per agency only when enacted', () => {
  const enacted = page('budget/2026/index.html');
  assert.ok(enacted.includes('Lines per area: number of lines, not pesos.'));
  assert.match(enacted, /City of Iloilo: 1 line<span/);
  assert.ok(enacted.includes('Lines per agency'));
  assert.match(enacted, /Synthetic Department: 3 lines<span/);
  const proposed = page('budget/2027/index.html');
  assert.ok(proposed.includes('Lines per area: number of lines, not pesos.'));
  assert.ok(!proposed.includes('Lines per agency'));
});
