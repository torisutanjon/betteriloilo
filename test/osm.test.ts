import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PbfWriter } from 'pbf';
import { culture, facilities, transport } from '../pipeline/adapters/osm.ts';
import { checkUrl } from '../pipeline/fetch.ts';
import { allow } from '../pipeline/sources.ts';
import type { Area } from '../lib/schemas.ts';
import { archive } from './pmtiles-fixture.ts';

// Synthetic features, shaped like the cultural_places layer of the HOT export.
type Synthetic = { tags: Record<string, string>; ring?: [number, number][]; line?: [number, number][] };

const zigzag = (n: number): number => (n << 1) ^ (n >> 31);

// A point at the tile centre, or a polygon of one ring; ClosePath (15) closes it.
const geometry = ({ ring, line }: Synthetic): number[] => {
  const points = ring ?? line ?? [[2048, 2048]];
  let [x, y] = [0, 0];
  const deltas = points.map(([px, py]) => {
    const d = [zigzag(px - x), zigzag(py - y)];
    [x, y] = [px, py];
    return d;
  });
  const first = [9, ...deltas[0]];
  if (!ring && !line) return first;
  const to = [...first, ((points.length - 1) << 3) | 2, ...deltas.slice(1).flat()];
  return ring ? [...to, 15] : to;
};

const tile = (features: Synthetic[], name = 'cultural_places'): Buffer => {
  const keys = [...new Set(features.flatMap((f) => Object.keys(f.tags)))];
  const values = [...new Set(features.flatMap((f) => Object.values(f.tags)))];
  const pbf = new PbfWriter();
  pbf.writeMessage(3, (_: null, layer: PbfWriter) => {
    layer.writeVarintField(15, 2);
    layer.writeStringField(1, name);
    for (const feature of features)
      layer.writeMessage(2, (_f: null, out: PbfWriter) => {
        out.writePackedVarint(
          2,
          Object.entries(feature.tags).flatMap(([k, v]) => [keys.indexOf(k), values.indexOf(v)]),
        );
        out.writeVarintField(3, feature.ring ? 3 : feature.line ? 2 : 1);
        out.writePackedVarint(4, geometry(feature));
      }, null);
    for (const key of keys) layer.writeStringField(3, key);
    for (const value of values)
      layer.writeMessage(4, (_v: null, out: PbfWriter) => out.writeStringField(1, value), null);
    layer.writeVarintField(5, 4096);
  }, null);
  return Buffer.from(pbf.finish());
};

const mapped = (id: string, extra: Record<string, string>): Synthetic => ({
  tags: { id, name: `Synthetic ${id}`, adm2_pcode: 'PH06030', adm3_pcode: 'PH0603001', ...extra },
});

// The first tile of zoom 12.
const Z12 = (4 ** 12 - 1) / 3;
const rows = (...tiles: Synthetic[][]): ReturnType<typeof culture.parse> =>
  culture.parse(archive(tiles.map((features, i) => [Z12 + i, 1, tile(features)])));

const area = (id: string, type: Area['type']): Area => ({
  id,
  name: id,
  type,
  parentId: null,
  psgc: { code: '0990100000', version: '2026-Q3', validFrom: null, validTo: null },
});
const registry = [area('psgc-0603001000', 'municipality'), area('iloilo-city', 'highly_urbanized_city')];

const layerOf = (...tiles: Synthetic[][]): { attribution: string; licence: string; features: any[] } => {
  const { layers } = culture.normalize(rows(...tiles), [{ id: 'snap' }] as never, registry);
  assert.equal(layers?.[0].name, 'culture-places');
  return JSON.parse(String(layers[0].text));
};

test('only the pinned ranges of the dataset and its CDN are fetched', () => {
  const targets = culture.discover();
  assert.equal(targets.length, 5);
  for (const t of targets) {
    assert.match(t.url, /\/resolve\/[a-f0-9]{40}\/ph_osm\.pmtiles#bytes=\d+-\d+$/);
    assert.match(t.sha256 ?? '', /^[a-f0-9]{64}$/);
    assert.equal(checkUrl(t.url, allow).intervalMs, 1000);
  }
  checkUrl('https://us.aws.cdn.hf.co/xet-bridge-us/a/b', allow);
  assert.throws(() => checkUrl('https://huggingface.co/datasets/other/x', allow));
});

test('keeps named heritage, tourism and culture places of Iloilo, once each', () => {
  const { features } = layerOf(
    [
      mapped('node/2', { historic: 'memorial' }),
      mapped('node/1', { tourism: 'museum', historic: 'yes', adm3_pcode: 'PH0603022' }),
      mapped('node/3', { amenity: 'library' }),
      mapped('node/4', { amenity: 'place_of_worship' }),
      mapped('node/5', { tourism: 'artwork' }),
      mapped('node/6', { historic: 'ruins', adm2_pcode: 'PH06079' }),
      { tags: { id: 'node/7', historic: 'ruins', adm2_pcode: 'PH06030', adm3_pcode: 'PH0603001' } },
    ],
    [mapped('node/2', { historic: 'memorial' })],
  );
  assert.deepEqual(
    features.map((f) => [f.properties.osmId, f.properties.kind, f.properties.areaId]),
    [
      ['node/1', 'museum', 'iloilo-city'],
      ['node/2', 'memorial', 'psgc-0603001000'],
      ['node/3', 'library', 'psgc-0603001000'],
    ],
  );
});

test('a feature is one point, without other tags, under its licence', () => {
  const ring: [number, number][] = [[0, 0], [4096, 0], [4096, 4096], [0, 4096]];
  const layer = layerOf([
    mapped('node/1', { historic: 'ruins', description: 'd', operator: 'o', website: 'w', 'addr:street': 'a' }),
    { ...mapped('way/2', { historic: 'building' }), ring },
  ]);
  assert.equal(layer.licence, 'ODbL 1.0');
  assert.match(layer.attribution, /OpenStreetMap contributors.*HOT/);
  const [node, way] = layer.features;
  assert.deepEqual(Object.keys(node.properties), ['osmId', 'name', 'kind', 'areaId']);
  assert.deepEqual(node.geometry, { type: 'Point', coordinates: [-179.956055, 85.047336] });
  // The mean of the four corners: the closing point is not counted again.
  assert.deepEqual(way.geometry, { type: 'Point', coordinates: [-179.956055, 85.047336], approximate: true });
});

test('a place outside the registry or with a strange id is refused', () => {
  assert.throws(() => layerOf([mapped('node/1', { historic: 'ruins', adm3_pcode: 'PH0699999' })]), /PH0699999/);
  assert.throws(() => layerOf([mapped('../x', { historic: 'ruins' })]));
});

// The first tile of zoom 13.
const Z13 = (4 ** 13 - 1) / 3;
// One tile holds one layer here: a list of [zoom's first tile, layer, features].
const transportOf = (...tiles: [number, string, Synthetic[]][]): Record<string, any[]> => {
  const raws = archive(
    tiles
      .map(([first, name, features], i): [number, number, Buffer] => [first + i, 1, tile(features, name)])
      .toSorted((a, b) => a[0] - b[0]),
  );
  const { layers = [] } = transport.normalize(transport.parse(raws), [{ id: 'snap' }] as never, registry);
  return Object.fromEntries(
    layers.map((l) => {
      const collection = JSON.parse(String(l.text));
      assert.equal(collection.licence, 'ODbL 1.0');
      assert.match(collection.attribution, /OpenStreetMap contributors.*HOT/);
      assert.equal(l.features, collection.features.length);
      return [l.name, collection.features];
    }),
  );
};

test('transport pins the zoom 12 and zoom 13 ranges of the same export', () => {
  const targets = transport.discover();
  assert.equal(targets.length, 10);
  assert.deepEqual(targets.slice(0, 5), culture.discover());
  assert.equal(new Set(targets.map((t) => t.upstreamRevision)).size, 1);
  for (const t of targets) assert.match(t.sha256 ?? '', /^[a-f0-9]{64}$/);
});

test('keeps bus stations, ports and aerodromes of Iloilo, named or not', () => {
  const { terminals } = transportOf(
    [Z12, 'points_of_interest', [mapped('node/1', { amenity: 'bus_station' }), mapped('node/2', { amenity: 'cafe' })]],
    [
      Z12,
      'sea_ports',
      [
        { tags: { id: 'node/3', adm2_pcode: 'PH06030', adm3_pcode: 'PH0603022' } },
        mapped('node/4', { adm2_pcode: 'PH06079' }),
      ],
    ],
    [Z12, 'airports', [mapped('way/5', { aeroway: 'aerodrome' }), mapped('way/6', { aeroway: 'helipad' })]],
    [Z12, 'points_of_interest', [mapped('node/1', { amenity: 'bus_station' })]],
  );
  assert.deepEqual(
    terminals.map((f) => [f.properties.osmId, f.properties.name, f.properties.kind, f.properties.areaId]),
    [
      ['node/1', 'Synthetic node/1', 'bus station', 'psgc-0603001000'],
      ['node/3', 'Unnamed', 'port or ferry', 'iloilo-city'],
      ['way/5', 'Synthetic way/5', 'aerodrome', 'psgc-0603001000'],
    ],
  );
});

test('main roads are lines with only highway and name, joined by both', () => {
  const road = (id: string, extra: Record<string, string>, line: [number, number][] = [[0, 0], [4096, 4096]]): Synthetic => ({
    tags: { id, adm2_pcode: 'PH06030', adm3_pcode: 'PH0603001', surface: 'concrete', ...extra },
    line,
  });
  const main = transportOf(
    [
      Z13,
      'roads',
      [
        road('way/1', { highway: 'primary', name: 'Synthetic Road' }),
        road('way/2', { highway: 'residential', name: 'Synthetic Lane' }),
        road('way/3', { highway: 'trunk' }),
        road('way/4', { highway: 'primary', name: 'Synthetic Far Road', adm2_pcode: 'PH06079' }),
        { ...road('node/5', { highway: 'primary' }), line: undefined },
      ],
    ],
    [Z13, 'roads', [road('way/1', { highway: 'primary', name: 'Synthetic Road' })]],
    // Zoom 12 roads are not used.
    [Z12, 'roads', [road('way/6', { highway: 'secondary', name: 'Synthetic Coarse Road' })]],
  )['main-roads'];
  assert.deepEqual(
    main.map((f) => [f.properties, f.geometry.type, f.geometry.coordinates.length]),
    [
      [{ highway: 'primary', name: 'Synthetic Road' }, 'MultiLineString', 2],
      [{ highway: 'trunk' }, 'MultiLineString', 1],
    ],
  );
  // Five decimals.
  assert.deepEqual(main[1].geometry.coordinates[0][0], [-180, 85.05113]);
});

const facilitiesOf = (...tiles: [string, Synthetic[]][]): Record<string, any[]> => {
  const raws = archive(tiles.map(([name, features], i): [number, number, Buffer] => [Z12 + i, 1, tile(features, name)]));
  const { layers = [] } = facilities.normalize(facilities.parse(raws), [{ id: 'snap' }] as never, registry);
  return Object.fromEntries(
    layers.map((l) => {
      const collection = JSON.parse(String(l.text));
      assert.equal(collection.licence, 'ODbL 1.0');
      assert.match(collection.attribution, /OpenStreetMap contributors.*HOT/);
      assert.equal(l.features, collection.features.length);
      return [l.name, collection.features];
    }),
  );
};
const summary = (features: any[]): unknown[] =>
  features.map((f) => [f.properties.osmId, f.properties.name, f.properties.kind, f.properties.areaId]);

test('facilities reuse the pinned culture ranges under the same source and licence', () => {
  assert.deepEqual(facilities.discover(), culture.discover());
  assert.equal(facilities.source, culture.source);
  assert.equal(facilities.rights, culture.rights);
  assert.deepEqual([facilities.period, facilities.maxDrift, facilities.areasFrom], ['2026-10', 0, 'boundaries']);
});

test('keeps schools, health, police and fire stations of Iloilo, once each', () => {
  const poi = (id: string, amenity: string, extra: Record<string, string> = {}): Synthetic =>
    mapped(id, { amenity, ...extra });
  const layers = facilitiesOf(
    [
      'points_of_interest',
      [
        poi('node/1', 'school'),
        poi('node/2', 'kindergarten'),
        poi('node/3', 'college'),
        poi('node/4', 'university', { adm3_pcode: 'PH0603022' }),
        poi('node/5', 'hospital'),
        poi('node/6', 'clinic'),
        poi('node/7', 'doctors'),
        poi('node/8', 'health_post'),
        { tags: { id: 'node/9', amenity: 'police', adm2_pcode: 'PH06030', adm3_pcode: 'PH0603001' } },
        poi('node/10', 'fire_station'),
        poi('node/20', 'pharmacy'),
        poi('node/21', 'dentist'),
        poi('node/22', 'school', { adm2_pcode: 'PH06079' }),
        poi('node/23', 'police', { name: 'Synthetic Tanod Outpost' }),
        poi('node/24', 'police', { name: 'Synthetic BATTALION Camp' }),
      ],
    ],
    ['points_of_interest', [poi('node/1', 'school')]],
    [
      'health_facilities',
      [
        mapped('node/30', { healthcare: 'birthing_centre' }),
        mapped('node/31', { healthcare: 'yes' }),
        mapped('node/32', { healthcare: 'midwife' }),
        mapped('node/33', { healthcare: 'laboratory' }),
        mapped('node/34', { healthcare: 'hospital', amenity: 'pharmacy' }),
      ],
    ],
    ['education_facilities', [poi('node/40', 'school')]],
  );
  assert.deepEqual(Object.keys(layers), ['schools', 'health', 'police', 'fire']);
  const city = 'iloilo-city';
  const town = 'psgc-0603001000';
  const row = (n: number, kind: string, areaId = town, name = `Synthetic node/${n}`): unknown[] =>
    [`node/${n}`, name, kind, areaId];
  assert.deepEqual(summary(layers.schools), [
    row(1, 'school'),
    row(2, 'kindergarten'),
    row(3, 'college'),
    row(4, 'university', city),
  ]);
  assert.deepEqual(summary(layers.health), [
    row(30, 'birthing_centre'),
    row(31, 'health_facility'),
    row(32, 'midwife'),
    row(5, 'hospital'),
    row(6, 'clinic'),
    row(7, 'doctors'),
    row(8, 'health_post'),
  ]);
  assert.deepEqual(summary(layers.police), [row(9, 'police', town, 'Unnamed')]);
  assert.deepEqual(summary(layers.fire), [row(10, 'fire_station')]);
  assert.deepEqual(Object.keys(layers.schools[0].properties), ['osmId', 'name', 'kind', 'areaId']);
});

test('a facility area is one approximate point, and an empty category has no layer', () => {
  const ring: [number, number][] = [[0, 0], [4096, 0], [4096, 4096], [0, 4096]];
  const layers = facilitiesOf(['points_of_interest', [{ ...mapped('way/2', { amenity: 'school' }), ring }]]);
  assert.deepEqual(Object.keys(layers), ['schools']);
  assert.equal(layers.schools[0].geometry.approximate, true);
});

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
const page = (path: string): string =>
  readFileSync(new URL(`../.fixture-out/${path}`, import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');

test('the culture page maps and lists places by area, with the licence and the gaps', () => {
  const html = page('culture/index.html');
  assert.equal(html.match(/<circle\b/g)?.length, 2);
  assert.match(html, /<h2[^>]*>Synthetic Municipality<\/h2>[\s\S]*Synthetic shrine/);
  assert.match(html, /<h2[^>]*>Synthetic City<\/h2>[\s\S]*Synthetic museum/);
  assert.match(html, /<a[^>]*href="https:\/\/www\.openstreetmap\.org\/node\/1"/);
  assert.match(html, /href="https:\/\/www\.openstreetmap\.org\/copyright"/);
  assert.match(html, /<input[^>]*type="search"/);
  for (const text of [/volunteer-mapped/i, /not an official/i, /DOT and NHCP/, /ODbL 1\.0/, /approximate/i, /Synthetic credit for culture/])
    assert.match(html, text);
  assert.match(page('index.html'), /<nav\b[\s\S]*href="\/culture\/"[\s\S]*<\/nav>/);
});

test('the transport page maps and lists terminals and named roads, with the licence and the gaps', () => {
  const html = page('transport/index.html');
  assert.equal(html.match(/<circle\b/g)?.length, 2);
  assert.match(html, /<path[^>]*class="road"/);
  assert.match(html, /<h3[^>]*>Synthetic Municipality<\/h3>[\s\S]*Synthetic bus terminal/);
  assert.match(html, /<h3[^>]*>Synthetic City<\/h3>[\s\S]*Unnamed/);
  assert.match(html, /<details><summary>1 road<\/summary><ul class="columns"><li>Synthetic Highway<\/li>/);
  assert.match(html, /<a[^>]*href="https:\/\/www\.openstreetmap\.org\/node\/3"/);
  assert.match(html, /href="https:\/\/www\.openstreetmap\.org\/copyright"/);
  for (const text of [
    /volunteer-mapped/i,
    /routes/i,
    /schedules/i,
    /Iloilo International Airport/,
    /LTFRB/,
    /ODbL 1\.0/,
    /Synthetic credit for transport/,
  ])
    assert.match(html, text);
  assert.match(page('index.html'), /<nav\b[\s\S]*href="\/transport\/"[\s\S]*<\/nav>/);
});

test('the culture and transport pages graph the mapped points per area', () => {
  for (const [path, caption, unit] of [
    ['culture/index.html', 'Mapped places per area', '1 place'],
    ['transport/index.html', 'Mapped terminals per area', '1 terminal'],
  ]) {
    const graph = /<figure class="bars">[\s\S]*?<\/figure>/.exec(page(path))?.[0] ?? '';
    assert.ok(graph.includes(caption), path);
    assert.ok(graph.includes('Coverage is uneven: a low count may mean unmapped.'), path);
    assert.ok(graph.includes(`Synthetic City: ${unit}<span`), path);
  }
});
