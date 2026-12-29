import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PbfWriter } from 'pbf';
import { culture } from '../pipeline/adapters/osm.ts';
import { checkUrl } from '../pipeline/fetch.ts';
import { allow } from '../pipeline/sources.ts';
import type { Area } from '../lib/schemas.ts';
import { archive } from './pmtiles-fixture.ts';

// Synthetic features, shaped like the cultural_places layer of the HOT export.
type Synthetic = { tags: Record<string, string>; ring?: [number, number][] };

const zigzag = (n: number): number => (n << 1) ^ (n >> 31);

// A point at the tile centre, or a polygon of one ring; ClosePath (15) closes it.
const geometry = (ring?: [number, number][]): number[] => {
  const points = ring ?? [[2048, 2048]];
  let [x, y] = [0, 0];
  const deltas = points.map(([px, py]) => {
    const d = [zigzag(px - x), zigzag(py - y)];
    [x, y] = [px, py];
    return d;
  });
  const first = [9, ...deltas[0]];
  return ring ? [...first, ((ring.length - 1) << 3) | 2, ...deltas.slice(1).flat(), 15] : first;
};

const tile = (features: Synthetic[]): Buffer => {
  const keys = [...new Set(features.flatMap((f) => Object.keys(f.tags)))];
  const values = [...new Set(features.flatMap((f) => Object.values(f.tags)))];
  const pbf = new PbfWriter();
  pbf.writeMessage(3, (_: null, layer: PbfWriter) => {
    layer.writeVarintField(15, 2);
    layer.writeStringField(1, 'cultural_places');
    for (const feature of features)
      layer.writeMessage(2, (_f: null, out: PbfWriter) => {
        out.writePackedVarint(
          2,
          Object.entries(feature.tags).flatMap(([k, v]) => [keys.indexOf(k), values.indexOf(v)]),
        );
        out.writeVarintField(3, feature.ring ? 3 : 1);
        out.writePackedVarint(4, geometry(feature.ring));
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
  return JSON.parse(layers[0].text);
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
