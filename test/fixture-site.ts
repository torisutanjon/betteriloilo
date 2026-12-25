// Builds the site from a synthetic release into .fixture-out/, for test/catalog.test.ts and test/places.test.ts.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, renameSync, rmSync } from 'node:fs';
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
  ],
  layers: Object.entries(layers).map(([name, text]) => layer(name, text)),
});

const population = dataset(
  'population-2024',
  'unverified',
  { observations: [{ value: 918273645546 }] },
  'PSA population terms not verified',
);

const dir = mkdtempSync(join(tmpdir(), 'bilo-site-'));
try {
  publish(
    dir,
    [
      { ...open, layers: { shapes: geo } },
      dataset('closed', 'unverified', { observations: [{ value: 918273645546 }] }),
      { ...places, layers },
      population,
    ],
    new Date('2026-01-05T00:00:00Z'),
  );
  execFileSync('yarn', ['build'], { stdio: 'inherit', env: { ...process.env, BILO_DATA_DIR: dir } });
  rmSync('.fixture-out', { recursive: true, force: true });
  renameSync('out', '.fixture-out');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
