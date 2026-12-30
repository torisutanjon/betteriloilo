import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { km, kmToTrack } from '../lib/region.ts';
import { typhoons } from '../pipeline/adapters/typhoons.ts';
import { extract } from '../pipeline/ibtracs.ts';
import { ingest } from '../pipeline/run.ts';
import type { Adapter, Raw } from '../pipeline/types.ts';

// Synthetic rows, shaped like IBTrACS: a header, a units row, then fixes.
const COLUMNS = ['SID', 'SEASON', 'NAME', 'ISO_TIME', 'NATURE', 'LAT', 'LON', 'TRACK_TYPE', 'TOKYO_WIND', 'TOKYO_PRES'];
const row = (extra: Record<string, string> = {}): Record<string, string> => ({
  SID: '2000001N10122',
  SEASON: '2000',
  NAME: 'SYNTHETIC',
  ISO_TIME: '2000-01-02 00:00:00',
  NATURE: 'TS',
  LAT: '10.5',
  LON: '122.5',
  TRACK_TYPE: 'main',
  TOKYO_WIND: '45',
  TOKYO_PRES: '990',
  ...extra,
});
const csv = (rows: Record<string, string>[], columns = COLUMNS): string =>
  [columns, ...rows.map((r) => columns.map((c) => r[c]))].map((cells) => cells.join(',')).join('\n') + '\n';
const later = { ISO_TIME: '2000-01-02 06:00:00', LON: '122' };

const featuresOf = (rows: Record<string, string>[]): { properties: any; geometry: any }[] => {
  const parsed = typhoons.parse([{ body: Buffer.from(csv(rows)) } as Raw]);
  const { layers } = typhoons.normalize(parsed, [{ id: 'snap' }] as never);
  assert.equal(layers?.[0].name, 'typhoons');
  return JSON.parse(String(layers[0].text)).features;
};

test('one line per storm, with times and winds; a blank wind is null, never 0', () => {
  const [storm, ...rest] = featuresOf([row({ ...later, TOKYO_WIND: ' ', TOKYO_PRES: ' ' }), row()]);
  assert.equal(rest.length, 0);
  assert.deepEqual(storm.geometry, { type: 'LineString', coordinates: [[122.5, 10.5], [122, 10.5]] });
  assert.deepEqual(storm.properties, {
    sid: '2000001N10122',
    season: 2000,
    name: 'SYNTHETIC',
    times: ['2000-01-02T00:00:00Z', '2000-01-02T06:00:00Z'],
    winds: [45, null],
    pressures: [990, null],
    natures: ['TS', 'TS'],
  });
  assert.equal(featuresOf([row({ NAME: 'NOT_NAMED' }), row({ ...later, NAME: 'NOT_NAMED' })])[0].properties.name, null);
});

test('a bad file is refused', () => {
  assert.throws(() => typhoons.parse([{ body: Buffer.from(csv([row()], COLUMNS.slice(1))) } as Raw]), /SID/);
  assert.throws(() => featuresOf([row()]), /2000001N10122/);
  const bad: Record<string, string>[] = [{ LAT: '' }, { LON: 'x' }, { TOKYO_WIND: 'x' }, { ISO_TIME: 'x' }];
  for (const extra of bad)
    assert.throws(() => featuresOf([row(), row({ ...later, ...extra })]), JSON.stringify(extra));
});

test('extraction keeps main tracks of storms in the region, clipped to 3 degrees around it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bilo-ibtracs-'));
  const columns = [...COLUMNS, 'OTHER'];
  const run = (rows: Record<string, string>[], head = columns): ReturnType<typeof extract> => {
    const path = join(dir, 'in.csv');
    const [header, ...body] = csv(rows, head).split('\n');
    writeFileSync(path, [header, head.map(() => ' ').join(','), ...body].join('\n'));
    return extract(path);
  };
  try {
    const { csv: out, sha256 } = await run([
      row({ OTHER: 'x' }),
      row({ LON: '127.5', ISO_TIME: 'kept' }),
      row({ LON: '128', ISO_TIME: 'too far' }),
      row({ TRACK_TYPE: 'spur-merge', ISO_TIME: 'spur' }),
      row({ TRACK_TYPE: 'PROVISIONAL', ISO_TIME: 'recent' }),
      row({ SID: 'elsewhere', LON: '126' }),
    ]);
    assert.match(sha256, /^[a-f0-9]{64}$/);
    const lines = out.trim().split('\n');
    assert.equal(lines[0], COLUMNS.join(','));
    assert.deepEqual(lines.slice(1).map((l) => l.split(',')[3]), ['2000-01-02 00:00:00', 'kept', 'recent']);
    await assert.rejects(run([row({ TRACK_TYPE: 'new-kind' })]), /new-kind/);
    await assert.rejects(run([row()], COLUMNS.filter((c) => c !== 'TOKYO_WIND')), /TOKYO_WIND/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a file target is never fetched, and a changed or unpinned file is refused', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bilo-typhoons-'));
  const net = {
    allow: [],
    fetch: (() => assert.fail('fetched')) as unknown as typeof fetch,
  };
  const [target] = typhoons.discover();
  const run = async (extra: object): Promise<{ status: string; reasons: string[] }> => {
    const adapter: Adapter = { ...(typhoons as Adapter), discover: () => [{ ...target, ...extra }] };
    const { results } = await ingest({ dir, adapters: [adapter], net });
    return results[0];
  };
  try {
    assert.equal((await run({})).status, 'published');
    const changed = await run({ sha256: 'a'.repeat(64) });
    assert.equal(changed.status, 'quarantined');
    assert.match(changed.reasons[0], /is not the pinned/);
    assert.match((await run({ sha256: null })).reasons[0], /pinned file/);
    assert.match((await run({ file: { path: 'package.json', retrievedAt: '2026-12-30' } })).reasons[0], /pinned file/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the distance to a track catches a storm passing between two points', () => {
  const town: [number, number] = [123, 11];
  const line: [number, number][] = [[121, 11.1], [125, 11.1]];
  assert.ok(Math.min(...line.map((p) => km(town, p))) > 200);
  assert.ok(Math.abs(kmToTrack(town, line) - 11.1) < 0.2);
  assert.ok(Math.abs(kmToTrack(town, [[123, 12], [123, 13]]) - 111.2) < 0.1);
  assert.ok(Math.abs(kmToTrack(town, [[123, 12]]) - 111.2) < 0.1);
});
