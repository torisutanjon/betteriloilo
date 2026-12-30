import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import type { FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { TownMoney } from '../lib/barangays.ts';
import { load } from './render.ts';

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
const page = (path: string): string =>
  readFileSync(new URL(`../.fixture-out/${path}`, import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '')
    .replaceAll('&#x27;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&');
const place = (code: string): string => page(`places/${code}/index.html`);

const town = place('0990100000');
const tables = [...town.matchAll(/<tbody>([\s\S]*?)<\/tbody>/g)].map((m) => m[1].split('</tr>').filter(Boolean));
const row = (rows: string[] | undefined, text: string): string => {
  const found = rows?.find((r) => r.includes(text));
  assert.ok(found, text);
  return found;
};

const CAUTION =
  "Money set aside in the national budget. Not the town's own budget, not proof it was spent or built. Only lines naming Iloilo are included.";

test('a town page adds up its enacted lines and says who added them', () => {
  for (const text of [
    'National budget lines naming Synthetic Municipality',
    '₱7,000.00',
    'Added up by BetterIloilo from 3 budget lines',
    '2022 to 2026',
    CAUTION,
    'Most enacted lines naming Iloilo are public works. Coverage differs by year.',
    'BetterGov.ph Budget API',
  ])
    assert.ok(town.includes(text), text);
});

const NEIGHBOUR = 'A line in this total may also cover a neighbouring town.';
const notCounted = (name: string): string => `Lines whose title does not give the town as "${name}, Iloilo" are not counted.`;

test('the total says what it may include and what it leaves out', () => {
  assert.ok(town.includes(NEIGHBOUR));
  assert.ok(town.includes(notCounted('Synthetic Municipality')));
  // City lines are placed by area, not by title.
  assert.doesNotMatch(place('0991000000'), /are not counted/);
});

test('all three buckets are shown with their amounts', () => {
  for (const [label, amount] of [
    ['Names one barangay', '₱1,000.00'],
    ['Names more than one place (shared, not split)', '₱2,000.00'],
    ['Town-wide, or barangay not clearly stated', '₱4,000.00'],
  ])
    assert.ok(town.includes(`<div><dt>${label}</dt><dd>${amount}, 1 budget line</dd></div>`), label);
});

test('barangays are ranked, and one without its own line shows no amount', () => {
  assert.equal(tables[0]?.length, 2);
  assert.ok(tables[0][0].includes('Second Village'));
  assert.ok(row(tables[0], 'Second Village').includes('₱1,000.00'));
  assert.ok(row(tables[0], 'Second Village').includes('href="/places/0990100002/"'));
  const third = row(tables[0], 'Third Village');
  assert.ok(third.includes('No line of its own'));
  assert.ok(third.includes('named in 1 shared line'));
  assert.doesNotMatch(third, /₱/);
  assert.ok(town.includes('We could not match a line to the other 1 barangay. Some may be named in lines counted as not clearly stated.'));
  assert.ok(town.includes('A name it does not recognise is counted as not clearly stated.'));
});

test('every line has its year, bucket and source link', () => {
  const lines = tables[1];
  assert.equal(lines?.length, 3);
  for (const r of lines) {
    assert.match(r, /href="https:\/\/example\.org\//);
    assert.match(r, /2025/);
    assert.match(r, /Names one barangay|Names more than one place|Town-wide/);
  }
  assert.ok(row(lines, 'Synthetic hall').includes('covers 2 lines'));
});

test('the City page is separate', () => {
  const city = place('0991000000');
  for (const text of ['₱6,000.00', 'from 2 budget lines']) assert.ok(city.includes(text), text);
});

test('province and barangay pages have no money', () => {
  for (const code of ['0990000000', '0990100001', '0990100002']) assert.doesNotMatch(place(code), /₱|Added up by/, code);
});

test('no page calls this the budget of the town', () => {
  // The caution says it is not the town's own budget.
  assert.doesNotMatch(town.replaceAll(CAUTION, ''), /town's budget|municipal budget/i);
  assert.doesNotMatch(town, /Proposed/);
});

async function render(money: Partial<TownMoney>, name = 'Nowhere', byTitle = true): Promise<string> {
  const { Money } = await load<{ Money: FunctionComponent<{ name: string; money: TownMoney; byTitle: boolean }> }>(
    '../app/places/[psgc]/money.tsx',
  );
  const none = { centavos: 0, lines: 0 };
  const empty: TownMoney = {
    total: none,
    buckets: { one: none, several: none, town: none },
    barangays: [],
    unnamed: 3,
    lines: [],
    twoTowns: [],
  };
  return renderToStaticMarkup(createElement(Money, { name, byTitle, money: { ...empty, ...money } }))
    .replaceAll('&#x27;', "'")
    .replaceAll('&quot;', '"');
}

const NONE = 'No enacted line naming Nowhere was found, 2022 to 2026. That does not mean it received nothing.';
const row2: TownMoney['lines'][number] = {
  id: 'x',
  title: 'Synthetic road',
  agency: 'DPWH',
  year: '2025',
  centavos: 100,
  mergedLines: 1,
  url: 'https://example.org/x',
  bucket: 'town',
  barangays: [],
};

test('a town with no line does not show zero pesos', async () => {
  const html = await render({});
  assert.ok(html.includes(NONE));
  assert.ok(html.includes(notCounted('Nowhere')));
  assert.doesNotMatch(html, /₱/);
  assert.doesNotMatch(await render({}, 'Nowhere', false), /are not counted/);
});

test('with no barangay listed, the unnamed ones are not called the other ones', async () => {
  const one = { centavos: 100, lines: 1 };
  const html = await render({ total: one, lines: [row2] });
  assert.ok(html.includes('We could not match a line to 3 barangays. Some may be named in lines counted as not clearly stated.'));
});

test('a town with only two-town lines lists them and gives no total', async () => {
  const html = await render({ twoTowns: [row2] });
  assert.ok(html.includes('National budget lines naming Nowhere'));
  assert.ok(html.includes('The only lines found give two towns in full, so no total is given.'));
  assert.ok(html.includes('Synthetic road'));
  assert.ok(!html.includes(NONE));
  assert.doesNotMatch(html, /₱0|not in the total above/);
});

test('a town page graphs its pesos by year and barangay, and links the 3D map', () => {
  const graphs = [...town.matchAll(/<figure class="bars">[\s\S]*?<\/figure>/g)].map((m) => m[0]);
  assert.equal(graphs.length, 2);
  assert.match(graphs[0], /2025: ₱7,000\.00<span/);
  assert.match(graphs[0], /2026: no line found<span/);
  assert.doesNotMatch(graphs[0], /₱0\.00/);
  assert.match(graphs[1], /<a[^>]*href="\/places\/0990100002\/"[^>]*>Second Village<\/a>: ₱1,000\.00<span/);
  assert.ok(!graphs[1].includes('Third Village'));
  assert.match(town, /<a[^>]*href="\/map\/\?place=0990100000"[^>]*>See it in 3D<\/a>/);
  assert.doesNotMatch(place('0990100001'), /See it in 3D/);
});
