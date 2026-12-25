// Builds the site from a synthetic release into .fixture-out/, for test/catalog.test.ts.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { publish } from '../pipeline/store.ts';
import type { Dataset } from '../pipeline/store.ts';

const geo = '{"type":"FeatureCollection","features":[]}';
const sha = createHash('sha256').update(geo).digest('hex');

const dataset = (id: string, status: 'permitted' | 'unverified', bundle: object): Dataset => ({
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
      note: status === 'permitted' ? null : 'Synthetic restriction note',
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
  layers: [{ name: 'shapes', mime: 'application/geo+json', features: 1, bytes: geo.length, sha256: sha }],
});

const dir = mkdtempSync(join(tmpdir(), 'bilo-site-'));
try {
  publish(
    dir,
    [{ ...open, layers: { shapes: geo } }, dataset('closed', 'unverified', { observations: [{ value: 918273645546 }] })],
    new Date('2026-01-05T00:00:00Z'),
  );
  execFileSync('yarn', ['build'], { stdio: 'inherit', env: { ...process.env, BILO_DATA_DIR: dir } });
  rmSync('.fixture-out', { recursive: true, force: true });
  renameSync('out', '.fixture-out');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
