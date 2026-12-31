// Builds the site from a synthetic release into .fixture-out/, for test/catalog.test.ts, test/places.test.ts
// test/budget-page.test.ts
// test/infrastructure-page.test.ts, test/irrigation.test.ts, test/osm.test.ts, test/hazard.test.ts, test/earthquakes-page.test.ts
// test/typhoons-page.test.ts and test/facilities-page.test.ts.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publish } from '../pipeline/store.ts';
import type { Dataset } from '../pipeline/store.ts';

const geo = '{"type":"FeatureCollection","features":[]}';
const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

const layer = (name: string, text: string): object => ({
  name,
  mime: 'application/geo+json',
  features: 1,
  bytes: Buffer.byteLength(text),
  sha256: sha256(text),
});

const dataset = (
  id: string,
  status: 'permitted' | 'unverified',
  bundle: object,
  note = 'Synthetic restriction note',
): Dataset => ({
  entry: {
    id,
    title: `Synthetic ${id}`,
    schemaVersion: '1',
    sources: [
      {
        id: 'src',
        organization: 'Synthetic Office',
        landingUrl: `https://example.org/${id}`,
        termsUrl: null,
        access: 'download',
        status: 'verified',
        cadence: null,
      },
    ],
    snapshots: [
      {
        id: 'snap',
        sourceId: 'src',
        url: 'https://example.org/a.csv',
        // 4 January in Manila.
        retrievedAt: '2026-01-03T20:00:00Z',
        published: null,
        sha256: 'a'.repeat(64),
        mime: 'text/csv',
        upstreamRevision: null,
      },
    ],
    period: '2024',
    coverage: `Synthetic coverage of ${id}`,
    gaps: [`Synthetic gap of ${id}`],
    records: 1,
    rights: {
      status,
      licence: 'CC0',
      attribution: `Synthetic credit for ${id}`,
      note: status === 'permitted' ? null : note,
    },
    validation: 'passed',
    files: [],
  },
  bundle: JSON.stringify(bundle),
});

const open = dataset('open', 'permitted', {
  areas: [
    {
      id: 'town',
      name: 'Synthetic Town',
      type: 'municipality',
      parentId: 'prov',
      psgc: { code: '0630000000', version: '2026-Q3', validFrom: null, validTo: null },
    },
  ],
  layers: [layer('shapes', geo)],
});

// Synthetic places: codes starting 099 are not real PSGC codes.
const area = (id: string, code: string, name: string, type: string, parentId: string | null): object => ({
  id,
  name,
  type,
  parentId,
  psgc: { code, version: '2026-Q3', validFrom: null, validTo: null },
});

const square = (psgc: string, name: string, type: string, west: number): string =>
  JSON.stringify({
    type: 'FeatureCollection',
    disclaimer: 'Synthetic disclaimer.',
    features: [
      {
        type: 'Feature',
        properties: { psgc, name, type },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [west, 10.7],
              [west + 0.1, 10.7],
              [west + 0.1, 10.8],
              [west, 10.8],
              [west, 10.7],
            ],
          ],
        },
      },
    ],
  });

const layers = {
  municipalities: square('0990100000', 'Synthetic Municipality', 'municipality', 122.4),
  'iloilo-city': square('0991000000', 'Synthetic City', 'highly_urbanized_city', 122.5),
  'iloilo-province': square('0990000000', 'Synthetic Province', 'province', 122.4),
};

const places = dataset('boundaries', 'permitted', {
  areas: [
    area('iloilo-province', '0990000000', 'Synthetic Province', 'province', null),
    area('iloilo-city', '0991000000', 'Synthetic City', 'highly_urbanized_city', null),
    area('psgc-0990100000', '0990100000', 'Synthetic Municipality', 'municipality', 'iloilo-province'),
    area('psgc-0990100001', '0990100001', 'Synthetic Barangay', 'barangay', 'psgc-0990100000'),
    area('psgc-0990100002', '0990100002', 'Second Village', 'barangay', 'psgc-0990100000'),
    area('psgc-0990100003', '0990100003', 'Third Village', 'barangay', 'psgc-0990100000'),
  ],
  layers: Object.entries(layers).map(([name, text]) => layer(name, text)),
});

const population = dataset(
  'population-2024',
  'unverified',
  { observations: [{ value: 918273645546 }] },
  'PSA population terms not verified',
);

// Synthetic budget lines: amounts in centavos, example.org links.
const line = (
  year: string,
  n: number,
  title: string,
  areaId: string | null,
  amounts: [string, number | null][],
  mergedLines = 1,
): object => ({
  id: `line-${year}-${n}`,
  year,
  title,
  agency: 'Synthetic Department',
  program: null,
  office: 'Synthetic District Office',
  expenseClass: null,
  areaId,
  mergedLines,
  snapshotId: 'snap',
  url: 'https://example.org/api/gaa?q=Iloilo&limit=500',
  originalId: `original-${year}-${n}`,
  amounts: amounts.map(([stage, value]) => ({
    stage,
    measure: value === null ? { state: 'not_applicable', unit: 'centavos' } : { state: 'reported', unit: 'centavos', value },
    url: stage === 'gaa' || value === null ? null : `https://example.org/${stage}.pdf#page=1`,
  })),
});

const budget = (id: string, budgetLines: object[]): Dataset => {
  const made = dataset(id, 'permitted', { areas: [], observations: [], budgetLines, areasFrom: 'boundaries' });
  made.entry.rights = { status: 'permitted', licence: 'CC BY 4.0', attribution: 'BetterGov.ph Budget API', note: null };
  return made;
};

const proposed = (senate: number | null): [string, number | null][] => [
  ['nep', 500000],
  ['house', 500000],
  ['senate', senate],
  ['bicam', 500000],
];

// DPWH lines for the infrastructure pages: one in a municipality, one in the City, one unplaced.
const project = (n: number, title: string, areaId: string, mergedLines = 1): object => ({
  ...line('2025', n, title, areaId, [['gaa', 400000]], mergedLines),
  url: `https://example.org/gaa/departments/18/programs?n=${n}`,
});

const enacted = budget('budget-gaa', [
  line('2026', 1, 'Synthetic enacted road', 'iloilo-province', [['gaa', 100000]], 2),
  line('2026', 2, 'Synthetic enacted hall', 'iloilo-city', [['gaa', 200000]]),
  line('2026', 3, 'Synthetic enacted program', null, [['gaa', 300000]]),
  project(1, 'Synthetic road, Synthetic Municipality, Iloilo', 'iloilo-province', 2),
  project(2, 'Synthetic city drainage', 'iloilo-city'),
  project(3, 'Synthetic unnamed bridge', 'iloilo-province'),
  line('2025', 4, 'Synthetic hall, Barangay Second Village, Synthetic Municipality, Iloilo', 'iloilo-province', [['gaa', 100000]], 2),
  line('2025', 5, 'Synthetic path, Brgy. Second Village to Brgy. Third Village, Synthetic Municipality, Iloilo', 'iloilo-province', [['gaa', 200000]]),
]);

const nextYear = budget('budget-2027-proposed', [
  { ...line('2027', 1, 'Synthetic proposed bridge', 'iloilo-province', proposed(null)), expenseClass: 'PS' },
  line('2027', 2, 'Synthetic proposed school', 'iloilo-city', proposed(500000)),
  line('2027', 3, 'Synthetic proposed clinic', null, proposed(500000)),
]);

// Synthetic irrigation projects: amounts in centavos.
const nia = (id: string, title: string, accomplishment: number | null): object => ({
  type: 'Feature',
  properties: {
    id,
    title,
    description: 'Synthetic works',
    areaId: 'psgc-0990100000',
    municipality: 'Synthetic Municipality',
    year: '2026',
    status: 'Synthetic status',
    remarks: 'synthetic',
    allotment: 9000000,
    contractCost: 0,
    obligation: 0,
    disbursement: 0,
    accomplishment,
    snapshotId: 'snap',
  },
  geometry: null,
});
const projects = JSON.stringify({
  type: 'FeatureCollection',
  features: [nia('a', 'Synthetic irrigation one', null), nia('b', 'Synthetic irrigation two', 0)],
});
const irrigation = dataset('irrigation', 'permitted', {
  areas: [],
  observations: [],
  layers: [layer('irrigation-projects', projects)],
});

// Synthetic mapped places inside the synthetic squares.
const spot = (osmId: string, name: string, kind: string, areaId: string, lon: number): object => ({
  type: 'Feature',
  properties: { osmId, name, kind, areaId },
  geometry: { type: 'Point', coordinates: [lon, 10.75], ...(osmId.startsWith('way') && { approximate: true }) },
});
const spots = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    spot('node/1', 'Synthetic shrine', 'wayside_shrine', 'psgc-0990100000', 122.45),
    spot('way/2', 'Synthetic museum', 'museum', 'iloilo-city', 122.55),
  ],
});
const culture = dataset('culture', 'permitted', {
  areas: [],
  observations: [],
  layers: [layer('culture-places', spots)],
});

const stops = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    spot('node/3', 'Synthetic bus terminal', 'bus station', 'psgc-0990100000', 122.45),
    spot('way/4', 'Unnamed', 'port or ferry', 'iloilo-city', 122.55),
  ],
});
const roads = JSON.stringify({
  type: 'FeatureCollection',
  features: [{ highway: 'primary', name: 'Synthetic Highway' }, { highway: 'trunk' }].map((properties) => ({
    type: 'Feature',
    properties,
    geometry: { type: 'MultiLineString', coordinates: [[[122.41, 10.71], [122.49, 10.79]]] },
  })),
});
const transportLayers = { terminals: stops, 'main-roads': roads };
const transport = dataset('transport', 'permitted', {
  areas: [],
  observations: [],
  layers: Object.entries(transportLayers).map(([name, text]) => layer(name, text)),
});

// Synthetic facilities: enough schools in one town for a second page of the list, and no fire station.
const facility = (n: number, name: string, kind: string, areaId = 'psgc-0990100000', lon = 122.45): object =>
  spot(`node/${n}`, name, kind, areaId, lon);
const facilityLayers = Object.fromEntries(
  Object.entries({
    schools: Array.from({ length: 22 }, (_, i) => facility(100 + i, `Synthetic school ${i + 1}`, 'school')),
    health: [facility(200, 'Synthetic hospital', 'hospital', 'iloilo-city', 122.55)],
    police: [facility(300, 'Unnamed', 'police')],
  }).map(([name, features]) => [name, JSON.stringify({ type: 'FeatureCollection', features })]),
);
const facilities = dataset('facilities', 'permitted', {
  areas: [],
  observations: [],
  layers: Object.entries(facilityLayers).map(([name, text]) => layer(name, text)),
});

// Two empty synthetic tiles.
const tiles = { 'flood-100yr-10-858-478': Buffer.from([1]), 'landslide-10-859-479': Buffer.from([2]) };
const hazards = dataset('hazards', 'permitted', {
  areas: [],
  observations: [],
  layers: Object.entries(tiles).map(([name, body]) => ({
    name,
    mime: 'application/vnd.mapbox-vector-tile',
    features: 1,
    bytes: body.length,
    sha256: createHash('sha256').update(body).digest('hex'),
  })),
});
hazards.entry.snapshots[0].upstreamRevision = '3820095a7e40b6bc852390d43a8c6d368d6fe081';
hazards.entry.snapshots[0].published = '2026-04-11';
hazards.entry.rights = { status: 'permitted', licence: 'ODbL 1.0', attribution: 'Project NOAH and contributors', note: null };

// Synthetic earthquakes: near the synthetic town unless said otherwise.
const quake = (id: string, time: string, mag: number, at: [number, number], extra: object = {}): object => ({
  type: 'Feature',
  properties: { id, time, mag, magType: 'mb', magError: 0.1, depth: 33, place: 'Synthetic place', catalogue: 'USGS', ...extra },
  geometry: { type: 'Point', coordinates: at },
});
const quakes = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    quake('synthold', '1950-01-02T00:00:00.000Z', 5, [122.45, 10.75], { catalogue: 'ISC-GEM' }),
    quake('synthsmall', '2000-01-02T00:00:00.000Z', 4.6, [122.45, 10.75]),
    quake('synthfar', '2010-01-02T00:00:00.000Z', 6.2, [124.4, 12.9], { place: 'Synthetic, comma place' }),
    quake('synthnear', '2020-03-04T00:00:00.000Z', 5.5, [122.5, 10.8], { magError: null }),
  ],
});
const earthquakes = dataset('earthquakes', 'permitted', {
  areas: [],
  observations: [],
  layers: [layer('earthquakes', quakes)],
});
earthquakes.entry.rights.licence = 'U.S. public domain (USGS); events marked ISC-GEM: CC BY-SA 3.0';

// Synthetic storm tracks: the first and last pass the synthetic town between their points.
const storm = (sid: string, name: string | null, date: string, winds: (number | null)[], coordinates: [number, number][]): object => ({
  type: 'Feature',
  properties: {
    sid,
    season: Number(date.slice(0, 4)),
    name,
    times: winds.map((_, i) => `${date}T0${i}:00:00Z`),
    winds,
    pressures: winds.map(() => null),
    natures: winds.map(() => 'TS'),
  },
  geometry: { type: 'LineString', coordinates },
});
const tracks = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    storm('1950001N10122', 'SYNTHOLD', '1950-01-02', [null, null], [[121, 10.75], [124, 10.75]]),
    storm('2010001N12124', 'SYNTHFAR', '2010-01-02', [80, 70], [[124, 12.9], [124.4, 12.9]]),
    storm('2020001N10122', 'UNNAMED', '2020-03-04', [40, 30, 90], [[124, 10.9], [121, 10.9], [119, 10.9]]),
  ],
});
const typhoons = dataset('typhoons', 'permitted', {
  areas: [],
  observations: [],
  layers: [layer('typhoons', tracks)],
});

const dir = mkdtempSync(join(tmpdir(), 'bilo-site-'));
try {
  publish(
    dir,
    [
      { ...open, layers: { shapes: geo } },
      dataset('closed', 'unverified', { observations: [{ value: 918273645546 }] }),
      { ...places, layers },
      population,
      enacted,
      nextYear,
      { ...irrigation, layers: { 'irrigation-projects': projects } },
      { ...culture, layers: { 'culture-places': spots } },
      { ...transport, layers: transportLayers },
      { ...facilities, layers: facilityLayers },
      { ...hazards, layers: tiles },
      { ...earthquakes, layers: { earthquakes: quakes } },
      { ...typhoons, layers: { typhoons: tracks } },
    ],
    new Date('2026-01-05T00:00:00Z'),
  );
  // 7 January in Manila.
  const at = '2026-01-06T20:00:00Z';
  const checks = {
    open: { at, status: 'published' },
    closed: { at, status: 'failed' },
    boundaries: { at, status: 'quarantined' },
  };
  writeFileSync(join(dir, 'report.json'), JSON.stringify({ checks }));
  execFileSync('yarn', ['build'], { stdio: 'inherit', env: { ...process.env, BILO_DATA_DIR: dir } });
  rmSync('.fixture-out', { recursive: true, force: true });
  renameSync('out', '.fixture-out');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
