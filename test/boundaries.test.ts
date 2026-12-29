import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { boundaries, PINS } from '../pipeline/adapters/boundaries.ts';
import { allow } from '../pipeline/sources.ts';
import { checkUrl } from '../pipeline/fetch.ts';
import type { Raw } from '../pipeline/types.ts';
import { Bundle, Snapshot } from '../lib/schemas.ts';

type Ring = [number, number][];
type Feature = {
  type: 'Feature';
  properties: Record<string, string | number>;
  geometry: { type: string; coordinates: unknown };
};

const CITY = 631000000;
const PASSI = 603035000;
const targets = boundaries.discover();
const codes = targets.slice(1).map((t) => Number(/municity-(\d+)\./.exec(t.url)![1]));

const square = (col: number, row: number): Ring => {
  const x = (i: number): number => 122 + i / 100;
  const y = (i: number): number => 10.5 + i / 100;
  return [
    [x(col), y(row)],
    [x(col + 1), y(row)],
    [x(col + 1), y(row + 1)],
    [x(col), y(row + 1)],
    [x(col), y(row)],
  ];
};
const feature = (properties: Feature['properties'], ring: Ring): Feature => ({
  type: 'Feature',
  properties,
  geometry: { type: 'Polygon', coordinates: [ring] },
});

// files[0] is the province file, files[i] the barangays of codes[i - 1].
function synthetic(): Feature[][] {
  let cell = 0;
  const units = codes.map((code) => {
    const ring = code === CITY ? square(50, 50) : square(cell % 7, Math.floor(cell++ / 7));
    const level = code === CITY || code === PASSI ? 'City' : 'Mun';
    return feature({ adm2_psgc: 603000000, adm3_psgc: code, adm3_en: `Unit ${code}`, geo_level: level }, ring);
  });
  let spare = 1721 - 40 * 43;
  const barangays = codes.map((code) =>
    Array.from({ length: code === CITY ? 180 : 40 + (spare-- > 0 ? 1 : 0) }, (_, i) =>
      feature(
        { adm2_psgc: 603000000, adm3_psgc: code, adm4_psgc: code + i + 1, adm4_en: `Bgy ${i}`, geo_level: 'Bgy' },
        square(0, 0),
      ),
    ),
  );
  return [units, ...barangays];
}

const snapshots = targets.map((t, i) =>
  Snapshot.parse({
    id: `faeldon-maps-${i}`,
    sourceId: boundaries.source.id,
    url: t.url,
    retrievedAt: '2026-12-25',
    published: t.published,
    sha256: t.sha256,
    mime: t.mime,
    upstreamRevision: t.upstreamRevision,
    rights: boundaries.rights,
  }),
);

const run = (files: Feature[][]): ReturnType<typeof boundaries.normalize> => {
  const raws = files.map(
    (features) => ({ body: Buffer.from(JSON.stringify({ type: 'FeatureCollection', features })) }) as Raw,
  );
  return boundaries.normalize(boundaries.parse(raws), snapshots);
};

const broken = (change: (files: Feature[][]) => void): (() => unknown) => {
  const files = synthetic();
  change(files);
  return () => run(files);
};

test('pins 45 allowed files', () => {
  const lines = Object.keys(PINS)
    .sort()
    .map((path) => `${path} ${PINS[path]}`);
  assert.equal(lines.length, 45);
  assert.equal(
    createHash('sha256').update(lines.join('\n')).digest('hex'),
    '868b403234e4b4bfdc78ce5bb8fb997794ff418bf91d0e0c6d5099a4adafaf52',
  );
  assert.equal(targets.length, 45);
  for (const target of targets) assert.equal(checkUrl(target.url, allow).intervalMs, 1000);
});

test('builds the area registry and four layers', () => {
  const { areas, observations, evidence, layers = [] } = run(synthetic());
  const snaps = snapshots;
  Bundle.parse({ sources: [boundaries.source], snapshots: snaps, areas, observations, evidence });
  assert.equal(areas.length, 1946);
  assert.equal(observations.length, 0);

  const byId = new Map(areas.map((a) => [a.id, a]));
  assert.equal(byId.get('iloilo-city')?.parentId, null);
  assert.equal(byId.get('iloilo-city')?.psgc.code, '0631000000');
  assert.equal(byId.get('psgc-0603035000')?.type, 'component_city');
  assert.equal(byId.get('psgc-0603035000')?.parentId, 'iloilo-province');
  assert.equal(byId.get('psgc-0631000001')?.parentId, 'iloilo-city');

  assert.deepEqual(
    layers.map((l) => [l.name, l.features]),
    [
      ['iloilo-province', 1],
      ['iloilo-city', 1],
      ['municipalities', 43],
      ['barangays', 1901],
    ],
  );
  const byCode = new Set(areas.map((a) => a.psgc.code));
  for (const layer of layers) {
    const collection = JSON.parse(String(layer.text));
    assert.match(collection.attribution, /NAMRIA and PSA via OCHA/);
    assert.match(collection.licence, /CC BY 3\.0 IGO/);
    assert.match(collection.mitNotice, /Copyright \(c\) James Faeldon[\s\S]*Permission is hereby granted/);
    assert.match(collection.disclaimer, /not a legal or survey reference/);
    assert.equal(collection.features.length, layer.features);
    for (const f of collection.features) assert.ok(byCode.has(f.properties.psgc));
    if (layer.name === 'municipalities')
      assert.ok(!collection.features.some((f: Feature) => f.properties.psgc === '0631000000'));
    // The City square is far from the grid, so a dissolve that included it would give two parts.
    if (layer.name === 'iloilo-province') assert.equal(collection.features[0].geometry.coordinates.length, 1);
  }
});

test('quarantines bad input', () => {
  assert.throws(broken((f) => f[1].pop()), /barangays/);
  assert.throws(broken((f) => f[0].pop()), /expected|unknown/);
  assert.throws(broken((f) => (f[1][1].properties.adm4_psgc = f[1][0].properties.adm4_psgc)), /duplicate/);
  assert.throws(
    broken((f) => {
      f[2].push(...f[1].splice(0).map((b) => ({ ...b, properties: { ...b.properties, adm3_psgc: codes[1] } })));
    }),
    /no barangays/,
  );
  assert.throws(broken((f) => (f[1][0].properties.adm3_psgc = codes[1])), /does not match/);
  assert.throws(broken((f) => (f[1][0] = feature(f[1][0].properties, square(0, 0).reverse()))), /clockwise/);
  assert.throws(broken((f) => (f[0][0].geometry.type = 'Point')));
});
