import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PbfWriter } from 'pbf';
import { hazards } from '../pipeline/adapters/hazard.ts';
import { checkUrl } from '../pipeline/fetch.ts';
import { en } from '../lib/strings.ts';
import { allow } from '../pipeline/sources.ts';
import type { Raw } from '../pipeline/types.ts';
import { archive } from './pmtiles-fixture.ts';
import { load } from './render.ts';

// A tile with one polygon carrying one numeric property.
const tile = (layerName: string, key: string, value: number): Buffer => {
  const pbf = new PbfWriter();
  pbf.writeMessage(3, (_: null, layer: PbfWriter) => {
    layer.writeVarintField(15, 2);
    layer.writeStringField(1, layerName);
    layer.writeMessage(2, (_f: null, out: PbfWriter) => {
      out.writePackedVarint(2, [0, 0]);
      out.writeVarintField(3, 3);
      out.writePackedVarint(4, [9, 0, 0, 18, 20, 0, 0, 20, 15]);
    }, null);
    layer.writeStringField(3, key);
    layer.writeMessage(4, (_v: null, out: PbfWriter) => out.writeVarintField(5, value), null);
    layer.writeVarintField(5, 4096);
  }, null);
  return Buffer.from(pbf.finish());
};

// Tile id of x, y at zoom 10: position on the Hilbert curve after the lower zooms.
function tileId(x: number, y: number): number {
  let d = 0;
  for (let s = 512; s > 0; s >>= 1) {
    const rx = x & s ? 1 : 0;
    const ry = y & s ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (ry === 0) {
      if (rx === 1) [x, y] = [s - 1 - x, s - 1 - y];
      [x, y] = [y, x];
    }
  }
  return (4 ** 10 - 1) / 3 + d;
}

const raws = (file: string, layer: string, key: string, cells: [number, number, number][]): Raw[] =>
  archive(
    cells
      .map(([x, y, value]): [number, number, Buffer] => [tileId(x, y), 1, tile(layer, key, value)])
      .toSorted((a, b) => a[0] - b[0]),
  ).map((raw) => ({ ...raw, url: raw.url.replace('a.pmtiles', `${file}.pmtiles`) }));

const all = (value = 3): Raw[] => [
  ...raws('flood_100yr', 'flood_100yr', 'Var', [[858, 478, 1], [862, 482, value], [857, 478, 1], [858, 483, 1]]),
  ...raws('landslide', 'landslide', 'HAZ', [[859, 479, 2]]),
  ...raws('storm_surge_ssa4', 'storm_surge_ssa4', 'HAZ', [[860, 480, 3]]),
];

test('pins byte ranges of the three NOAH archives, and only those', () => {
  const targets = hazards.discover();
  assert.equal(targets.length, 13);
  for (const t of targets) {
    assert.match(t.url, /\/resolve\/[a-f0-9]{40}\/PMTiles\/layers\/(flood_100yr|landslide|storm_surge_ssa4)\.pmtiles#bytes=\d+-\d+$/);
    assert.match(t.sha256 ?? '', /^[a-f0-9]{64}$/);
    assert.equal(checkUrl(t.url, allow).intervalMs, 1000);
    const [from, to] = t.url.split('=')[1].split('-').map(Number);
    assert.ok(to - from + 1 <= t.maxBytes);
  }
  assert.equal(hazards.rights.licence, 'ODbL 1.0');
  assert.match(hazards.rights.attribution, /Project NOAH and contributors/);
});

test('keeps the zoom 10 tiles around Iloilo, unzipped, one layer each', () => {
  const { layers = [] } = hazards.normalize(hazards.parse(all()), []);
  assert.deepEqual(
    layers.map((l) => [l.name, l.mime, l.features]),
    ['flood-100yr-10-858-478', 'flood-100yr-10-862-482', 'landslide-10-859-479', 'storm-surge-ssa4-10-860-480'].map(
      (name) => [name, 'application/vnd.mapbox-vector-tile', 1],
    ),
  );
  assert.deepEqual(layers[0].text, tile('flood_100yr', 'Var', 1));
});

test('refuses a hazard level outside 1 to 3, a missing layer or a missing archive', () => {
  assert.throws(() => hazards.parse(all(4)), /level/);
  assert.throws(() => hazards.parse(raws('flood_100yr', 'other', 'Var', [[858, 478, 1]])), /layer/);
  assert.throws(() => hazards.parse(all().slice(0, 2)), /landslide/);
});

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
const page = (path: string): string =>
  readFileSync(new URL(`../.fixture-out/${path}`, import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');

test('the hazards page states the legend, the limits, the edition and a fallback', () => {
  const html = page('hazards/index.html');
  for (const text of [
    /modelled/i,
    /not a forecast or (a )?warning/i,
    /single (building|site)/i,
    /PAGASA/,
    /MGB/,
    /LGU/,
    /evacuation/i,
    /does not mean.{0,20}safe/i,
    /Low/,
    /Medium/,
    /High/,
    /No dwelling zone/,
    /1\.5 m/,
    /WebGL/,
    /revision 3820095/,
    /ODbL 1\.0/,
    /Project NOAH and contributors/,
  ])
    assert.match(html, text);
  assert.match(page('index.html'), /<nav\b[\s\S]*href="\/hazards\/"[\s\S]*<\/nav>/);
});

test('the data page counts tiles instead of linking each one', () => {
  const html = page('data/index.html');
  assert.match(html, /2 map tiles/);
  assert.doesNotMatch(html, /\.pbf/);
  assert.match(html, /href="\/data\/public\/hazards\.json"/);
  assert.ok(readFileSync(new URL('../.fixture-out/data/public/hazards/flood-100yr-10-858-478.pbf', import.meta.url)));
});

test('the hazards map writes one name per town, not one per island', async () => {
  type Style = { sources: Record<string, unknown>; layers: { type: string; source?: string }[] };
  const { style } = await load<{ style: (holes: []) => Style }>('../app/hazards/map.tsx');
  const { layers, sources } = style([]);
  // Point labels, filled from labels() once the shapes arrive.
  assert.deepEqual(layers.filter((l) => l.type === 'symbol').map((l) => l.source), ['names']);
  assert.ok(sources.names);
});

test('a lost hazards map is announced on its own', async () => {
  type Status = { lost: boolean; hazard: 'landslide'; loading: boolean; incomplete: boolean };
  const { statusOf } = await load<{ statusOf: (s: Status) => string }>('../app/hazards/map.tsx');
  assert.equal(statusOf({ lost: true, hazard: 'landslide', loading: true, incomplete: false }), en.hazards.lost);
});
