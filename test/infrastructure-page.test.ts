import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
const page = (path: string): string =>
  readFileSync(new URL(`../.fixture-out/${path}`, import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '')
    .replaceAll('&#x27;', "'")
    .replaceAll('&amp;', '&');

const rows = (html: string): string[] => /<tbody>([\s\S]*)<\/tbody>/.exec(html)?.[1].split('</tr>').filter(Boolean) ?? [];

const CAVEATS = [
  'These are budget records. They do not show whether work started or finished, or who the contractor is.',
  'Approximate: a project is placed on the whole municipality or city named in its text, not at its site.',
  'Years and stages are listed separately. Do not add them.',
  'The same work can appear as an enacted and a proposed record.',
];
const places = { '0990100000': 'Synthetic road', '0991000000': 'Synthetic city drainage', 'not-placed': 'Synthetic unnamed bridge' };

test('the index links every place, in the drawing and in a list with its record count', () => {
  // <main> only: the header brand is an svg too.
  const html = page('infrastructure/index.html').split('<main')[1] ?? '';
  const [, list = ''] = html.split('</svg>');
  const svg = /<svg\b[\s\S]*<\/svg>/.exec(html)?.[0] ?? '';
  for (const code of ['0990100000', '0991000000']) {
    assert.match(svg, new RegExp(`<a[^>]*href="/infrastructure/${code}/"`), code);
    assert.match(list, new RegExp(`<a[^>]*href="/infrastructure/${code}/"[^>]*>[^<]+</a>: 1 record<`), code);
  }
  assert.match(list, /<a[^>]*href="\/infrastructure\/not-placed\/"[^>]*>Not placed<\/a>: 1 record</);
  for (const text of [...CAVEATS, 'BetterGov.ph Budget API', 'Synthetic credit for boundaries']) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /₱/);
});

test('a place page lists only its records, with costs by year and stage and source links', () => {
  for (const [place, title] of Object.entries(places)) {
    const html = page(`infrastructure/${place}/index.html`);
    assert.equal(rows(html).length, 1, place);
    for (const text of [title, 'Department of Public Works and Highways (DPWH)', '2025, Enacted: General Appropriations Act']) {
      assert.ok(rows(html)[0].includes(text), `${place}: ${text}`);
    }
    assert.match(rows(html)[0], /<a href="https:\/\/example\.org\/gaa\/departments\/18\/[^"]*">₱/);
    for (const text of [...CAVEATS, 'role="status"', '<noscript>', 'tabindex="0"', 'type="search"', 'BetterGov.ph Budget API'])
      assert.ok(html.includes(text), `${place}: ${text}`);
    assert.doesNotMatch(html, /<tfoot|BAFE/);
  }
  assert.match(rows(page('infrastructure/0990100000/index.html'))[0], /href="\/infrastructure\/0990100000\/"[\s\S]*covers 2 lines/);
  assert.match(rows(page('infrastructure/not-placed/index.html'))[0], /Not placed/);
});

test('only places and not-placed have pages', () => {
  for (const path of ['0990000000', '0990100001', 'none'])
    assert.ok(!existsSync(new URL(`../.fixture-out/infrastructure/${path}/index.html`, import.meta.url)), path);
});

test('the navigation links to infrastructure', () => {
  assert.match(page('index.html'), /<nav\b[\s\S]*href="\/infrastructure\/"[\s\S]*<\/nav>/);
});

test('the index graphs records per place and shades the map by them', () => {
  const html = page('infrastructure/index.html').split('<main')[1] ?? '';
  assert.ok(html.includes('<figcaption>Records per place: number of records, not pesos.</figcaption>'));
  assert.match(html, /<path[^>]*style="fill:#C9574F"/);
  assert.match(html, /<ul class="classes">[\s\S]*200\+/);
});
