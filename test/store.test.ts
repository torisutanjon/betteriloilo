import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { findRaw, publish, readCurrent, rollback, rolledBack, saveRaw } from '../pipeline/store.ts';
import type { Dataset } from '../pipeline/store.ts';
import type { Target } from '../pipeline/types.ts';

// Everything here is synthetic (made up for the tests).
const sha = (data: string): string => createHash('sha256').update(data).digest('hex');
const temp = (t: TestContext): string => {
  const dir = mkdtempSync(join(tmpdir(), 'bilo-store-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const target: Target = {
  url: 'https://example.org/a.csv',
  served: 'text/csv',
  mime: 'text/csv',
  sha256: null,
  upstreamRevision: null,
  published: null,
  maxBytes: 100,
};
const got = { body: Buffer.from('a,b'), etag: '"v1"' };
const dataset = (bundle: string, status: 'permitted' | 'unverified' = 'permitted'): Dataset => ({
  entry: {
    id: 'set',
    title: 'Synthetic',
    schemaVersion: '1',
    sources: [
      {
        id: 'src',
        organization: 'Synthetic',
        landingUrl: 'https://example.org',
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
        retrievedAt: '2026-01-02T03:04:05Z',
        published: null,
        sha256: 'a'.repeat(64),
        mime: 'text/csv',
        upstreamRevision: null,
      },
    ],
    period: '2024',
    coverage: 'Synthetic',
    gaps: [],
    records: 1,
    rights: { status, licence: 'CC0', attribution: 'Synthetic', note: status === 'permitted' ? null : 'Synthetic' },
    validation: 'passed',
    files: [],
  },
  bundle,
});
const day = new Date('2026-01-02T03:04:05Z');

const geo = '{"type":"FeatureCollection","features":[]}';
const layered = (status: 'permitted' | 'unverified' = 'permitted', name = 'shapes'): Dataset => ({
  ...dataset(
    JSON.stringify({
      layers: [{ name, mime: 'application/geo+json', features: 1, bytes: geo.length, sha256: sha(geo) }],
    }),
    status,
  ),
  layers: { [name]: geo },
});

test('saving the same bytes twice keeps the first retrieval', (t) => {
  const dir = temp(t);
  const first = saveRaw(dir, 'src', target, got, day);
  const second = saveRaw(dir, 'src', target, got, new Date('2026-02-02T00:00:00Z'));
  assert.equal(second.retrievedAt, first.retrievedAt);
  assert.deepEqual(findRaw(dir, 'src', target.url), first);
  assert.deepEqual(readdirSync(join(dir, 'raw/src')), [first.sha256]);
  for (const file of ['body', 'retrieval.json'])
    assert.equal(statSync(join(dir, 'raw/src', first.sha256, file)).mode & 0o777, 0o444);
});

test('findRaw returns the newest, null when absent, and rejects a tampered body', (t) => {
  const dir = temp(t);
  assert.equal(findRaw(dir, 'src', target.url), null);
  saveRaw(dir, 'src', target, got, day);
  const newer = saveRaw(dir, 'src', target, { body: Buffer.from('c,d'), etag: null }, new Date('2026-02-02T00:00:00Z'));
  assert.equal(findRaw(dir, 'src', target.url)?.sha256, newer.sha256);
  const body = join(dir, 'raw/src', newer.sha256, 'body');
  chmodSync(body, 0o644);
  writeFileSync(body, 'x');
  assert.throws(() => findRaw(dir, 'src', target.url), /hash/);
});

test('source and dataset ids cannot escape the data directory', (t) => {
  const dir = temp(t);
  assert.throws(() => saveRaw(dir, '../x', target, got, day), /invalid id/);
  assert.throws(() => findRaw(dir, '../x', target.url), /invalid id/);
  assert.throws(() => rolledBack(dir, '../x', '{}'), /invalid id/);
  const bad = dataset('{}');
  bad.entry.id = '../x';
  assert.throws(() => publish(dir, [bad], day));
  assert.equal(readCurrent(dir), null);
});

test('two publishes on one day are numbered and chained', (t) => {
  const dir = temp(t);
  assert.equal(publish(dir, [dataset('{"a":1}')], day), '2026-01-02.1');
  assert.equal(publish(dir, [dataset('{"a":2}')], day), '2026-01-02.2');
  const current = readCurrent(dir);
  assert.equal(current?.release.previousVersion, '2026-01-02.1');
  assert.equal(current?.datasets.get('set')?.bundle, '{"a":2}');
  assert.deepEqual(readdirSync(join(dir, 'releases')).sort(), ['2026-01-02.1', '2026-01-02.2']);
});

test('a withheld dataset puts only release.json in public/', (t) => {
  const dir = temp(t);
  const version = publish(dir, [dataset('{}', 'unverified')], day);
  assert.deepEqual(readdirSync(join(dir, 'releases', version, 'public')), ['release.json']);
  assert.deepEqual(readdirSync(join(dir, 'releases', version, 'private')), ['set.json']);
  assert.deepEqual(readCurrent(dir)?.release.datasets[0].files, []);
});

test('a permitted dataset is public with a matching hash', (t) => {
  const dir = temp(t);
  const version = publish(dir, [dataset('{"a":1}')], day);
  const [file] = readCurrent(dir)!.release.datasets[0].files;
  assert.deepEqual(file, { path: 'public/set.json', mime: 'application/json', bytes: 7, sha256: sha('{"a":1}') });
  const path = join(dir, 'releases', version, file.path);
  assert.equal(readFileSync(path, 'utf8'), '{"a":1}');
  writeFileSync(path, '{"a":9}');
  assert.throws(() => readCurrent(dir), /hash/);
});

test('a private bundle that does not match the public hash is rejected', (t) => {
  const dir = temp(t);
  const version = publish(dir, [dataset('{"a":1}')], day);
  writeFileSync(join(dir, 'releases', version, 'private', 'set.json'), '{"a":9}');
  assert.throws(() => readCurrent(dir), /hash/);
});

test('a version folder without a pointer change leaves the old release current', (t) => {
  const dir = temp(t);
  publish(dir, [dataset('{}')], day);
  mkdirSync(join(dir, 'releases/2026-01-02.2'));
  assert.equal(readCurrent(dir)?.release.version, '2026-01-02.1');
  assert.equal(publish(dir, [dataset('{}')], day), '2026-01-02.3');
});

test('rollback walks back, marks what it left and stops at the first release', (t) => {
  const dir = temp(t);
  for (const bundle of ['1', '2', '3']) publish(dir, [dataset(bundle)], day);
  assert.equal(rolledBack(dir, 'set', '3'), null);
  assert.equal(rollback(dir), '2026-01-02.2');
  assert.equal(rolledBack(dir, 'set', '3'), '2026-01-02.3');
  assert.equal(rollback(dir), '2026-01-02.1');
  assert.equal(readCurrent(dir)?.datasets.get('set')?.bundle, '1');
  assert.throws(() => rollback(dir), /previous/);
  assert.equal(readCurrent(dir)?.release.version, '2026-01-02.1');
  assert.equal(rolledBack(dir, 'set', '1'), null);
});

test('rollback changes nothing when the previous release is unreadable', (t) => {
  const dir = temp(t);
  publish(dir, [dataset('1')], day);
  publish(dir, [dataset('2')], day);
  rmSync(join(dir, 'releases/2026-01-02.1'), { recursive: true });
  assert.throws(() => rollback(dir));
  assert.equal(readCurrent(dir)?.release.version, '2026-01-02.2');
  assert.equal(rolledBack(dir, 'set', '2'), null);
});

test('a current pointer that is not a version is rejected', (t) => {
  const dir = temp(t);
  writeFileSync(join(dir, 'current'), '../../x');
  assert.throws(() => readCurrent(dir), /version/);
  assert.throws(() => publish(dir, [dataset('{}')], day), /version/);
});

test('a permitted layer is written to public and private with a matching hash', (t) => {
  const dir = temp(t);
  const version = publish(dir, [layered()], day);
  const root = join(dir, 'releases', version);
  const [, file] = readCurrent(dir)!.release.datasets[0].files;
  assert.deepEqual(file, {
    path: 'public/set/shapes.geojson',
    mime: 'application/geo+json',
    bytes: geo.length,
    sha256: sha(geo),
  });
  assert.equal(readFileSync(join(root, file.path), 'utf8'), geo);
  assert.equal(readFileSync(join(root, 'private/set/shapes.geojson'), 'utf8'), geo);
  assert.deepEqual(readCurrent(dir)?.datasets.get('set')?.layers, { shapes: geo });
});

test('an unverified layer is private only', (t) => {
  const dir = temp(t);
  const version = publish(dir, [layered('unverified')], day);
  assert.deepEqual(readdirSync(join(dir, 'releases', version, 'public')), ['release.json']);
  assert.deepEqual(readCurrent(dir)?.datasets.get('set')?.layers, { shapes: geo });
});

test('a tampered layer copy is rejected', (t) => {
  for (const [status, copy] of [
    ['permitted', 'public/set/shapes.geojson'],
    ['permitted', 'private/set/shapes.geojson'],
    ['unverified', 'private/set/shapes.geojson'],
  ] as const) {
    const dir = temp(t);
    const version = publish(dir, [layered(status)], day);
    writeFileSync(join(dir, 'releases', version, copy), '{}');
    assert.throws(() => readCurrent(dir), /hash/, `${status} ${copy}`);
  }
});

test('publish refuses a missing, extra or altered layer text and a path-like name', (t) => {
  const dir = temp(t);
  assert.throws(() => publish(dir, [{ ...layered(), layers: {} }], day), /layer/);
  assert.throws(() => publish(dir, [{ ...layered(), layers: { shapes: geo, more: geo } }], day), /layer/);
  assert.throws(() => publish(dir, [{ ...layered(), layers: { shapes: '{}' } }], day), /layer/);
  assert.throws(() => publish(dir, [{ ...dataset('{}'), layers: { shapes: geo } }], day), /layer/);
  assert.throws(() => publish(dir, [layered('permitted', '../../x')], day));
  assert.equal(readCurrent(dir), null);
});

test('publish refuses an observation outside its area registry', (t) => {
  const dir = temp(t);
  const registry = dataset(JSON.stringify({ areas: [{ id: 'town' }] }));
  registry.entry.id = 'registry';
  const using = (areaId: string): Dataset => dataset(JSON.stringify({ areasFrom: 'registry', observations: [{ areaId }] }));
  const version = publish(dir, [registry, using('town')], day);
  assert.throws(() => publish(dir, [registry, using('nope')], day), { message: 'set: area nope is not in registry' });
  assert.throws(() => publish(dir, [using('town')], day), { message: 'set: area town is not in registry' });
  assert.equal(readCurrent(dir)?.release.version, version);
});
