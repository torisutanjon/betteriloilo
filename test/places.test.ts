import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
const site = new URL('../.fixture-out/', import.meta.url);
const page = (path: string): string =>
  readFileSync(new URL(path, site), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');

const linksTo = (html: string, code: string): boolean => new RegExp(`<a[^>]*href="/places/${code}/"`).test(html);
const provenance = ['Source', 'Period', 'Retrieved', 'Release date', 'Limitations', 'Licence', 'Credit'];

test('places lists province units and the City separately, with provenance', () => {
  const html = page('places/index.html');
  const [province, city] = html.split(/<h2[^>]*>City of Iloilo<\/h2>/);
  assert.ok(city, 'City heading');
  assert.ok(linksTo(province, '0990100000'));
  assert.ok(!linksTo(province, '0991000000'));
  assert.ok(linksTo(city, '0991000000'));
  for (const text of [...provenance, 'Synthetic disclaimer.']) assert.ok(html.includes(text), text);
});

test('a place page shows its links, code, provenance and why population is missing', () => {
  const html = page('places/0990100000/index.html');
  assert.match(html, /<h1[^>]*>Synthetic Municipality<\/h1>/);
  assert.ok(linksTo(html, '0990000000'), 'parent');
  assert.ok(linksTo(html, '0990100001'), 'barangay');
  for (const text of [
    ...provenance,
    'PSGC',
    '0990100000',
    '2026-01-04',
    'https://example.org/boundaries',
    'Synthetic coverage of boundaries',
    'Synthetic gap of boundaries',
    'Synthetic disclaimer.',
    'Synthetic credit for boundaries',
    'Not published: PSA population terms not verified',
  ])
    assert.ok(html.includes(text), text);
});

test('no page holds an unpublished value', () => {
  for (const entry of readdirSync(site, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    assert.ok(!readFileSync(path, 'utf8').includes('918273645546'), path);
  }
});

test('the map links every unit and the City, in the drawing and in a list', () => {
  // <main> only: the header brand is an svg too.
  const html = page('map/index.html').split('<main')[1] ?? '';
  const svg = /<svg\b[\s\S]*<\/svg>/.exec(html)?.[0] ?? '';
  assert.doesNotMatch(svg, /role="img"/);
  assert.match(svg, /aria-labelledby=/);
  const outside = html.replace(svg, '');
  for (const code of ['0990100000', '0991000000']) {
    assert.ok(linksTo(svg, code), `svg ${code}`);
    assert.ok(linksTo(outside, code), `list ${code}`);
  }
  assert.match(svg, /<title>Synthetic City/);
  assert.match(html, /dashed/i);
});

test('every new page has the navigation links', () => {
  for (const path of ['index.html', 'places/index.html', 'places/0990100001/index.html', 'map/index.html']) {
    const nav = (page(path).match(/<nav\b[\s\S]*?<\/nav>/g) ?? []).join('');
    for (const href of ['/', '/places/', '/map/', '/data/']) assert.ok(nav.includes(`href="${href}"`), `${path} ${href}`);
  }
});

test('map paths handle multipolygons and put north at the top', async () => {
  const { mapPaths } = await import('../lib/places.ts');
  const ring = (y: number): [number, number][] => [
    [122, y],
    [122.1, y],
    [122.1, y + 0.1],
    [122, y],
  ];
  const { viewBox, paths } = mapPaths([
    {
      type: 'Feature',
      properties: { psgc: '0990100000', name: 'A', type: 'municipality' },
      geometry: { type: 'MultiPolygon', coordinates: [[ring(10)], [ring(11)]] },
    },
  ]);
  assert.match(viewBox, /^0 0 \d+(\.\d+)? \d+(\.\d+)?$/);
  const [south, north] = [...paths[0].d.matchAll(/M[\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
  assert.ok(north < south);
});

test('map paths keep one decimal, which an 800 wide view cannot tell from two', async () => {
  const { mapPaths } = await import('../lib/places.ts');
  const { viewBox, paths } = mapPaths([
    {
      type: 'Feature',
      properties: { psgc: '0990100000', name: 'A', type: 'municipality' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [122, 10],
            [122.0317, 10],
            [122.07, 10.0913],
            [122, 10],
          ],
        ],
      },
    },
  ]);
  assert.doesNotMatch(`${viewBox} ${paths[0].d}`, /\.\d\d/);
});
