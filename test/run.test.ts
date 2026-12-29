import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { Bundle } from '../lib/schemas.ts';
import { psgcMirror } from '../pipeline/adapters/psgc-mirror.ts';
import type { Net } from '../pipeline/fetch.ts';
import { drift, ingest } from '../pipeline/run.ts';
import type { Report } from '../pipeline/run.ts';
import { adapters, allow, EVERY_DAYS, scheduled } from '../pipeline/sources.ts';
import { readChecks, readCurrent, rollback } from '../pipeline/store.ts';
import type { Adapter } from '../pipeline/types.ts';

// Fake fetch and sleep: nothing here touches the network.
const csv = readFileSync(new URL('fixtures/psgc-mirror.csv', import.meta.url), 'utf8');
const changed = csv.replace(',473728,', ',473729,');
const sha = (text: string): string => createHash('sha256').update(text).digest('hex');

const [target] = psgcMirror.discover();
// The fixture is two rows of the pinned file, so the pin is overridden.
// The registry is another dataset, so here the adapter is given the fixture's areas and emits them itself.
const { areas } = Bundle.parse(
  JSON.parse(readFileSync(new URL('fixtures/population-2024.json', import.meta.url), 'utf8')),
);
const normalize: Adapter['normalize'] = (rows, snapshots) => {
  const got = (psgcMirror as Adapter).normalize(rows, snapshots, areas);
  const named = areas.map((a) => ({
    recordId: a.id,
    field: '10-digit PSGC',
    snapshotId: snapshots[0].id,
    url: snapshots[0].url,
    locator: `row ${a.psgc.code}`,
    originalId: null,
    originalValue: a.psgc.code,
    verification: 'unverified' as const,
  }));
  return { ...got, areas, evidence: [...named, ...got.evidence] };
};
const pinned = (body: string, over: Partial<Adapter> = {}): Adapter => ({
  ...psgcMirror,
  areasFrom: undefined,
  normalize,
  discover: () => [{ ...target, sha256: sha(body) }],
  ...over,
});

const serve = (body: string, status = 200): Net => ({
  allow,
  sleep: async () => {},
  fetch: async () =>
    new Response(status === 200 ? body : null, {
      status,
      headers: { 'content-type': 'text/plain', etag: `"${sha(body)}"` },
    }),
});

const temp = (t: TestContext): string => {
  const dir = mkdtempSync(join(tmpdir(), 'run-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

let day = 0;
const run = (dir: string, body: string, over: Partial<Adapter> = {}, accept?: string): Promise<Report> =>
  ingest({ dir, adapters: [pinned(body, over)], net: serve(body), accept, now: new Date(Date.UTC(2026, 0, ++day)) });

const files = (dir: string): string[] => readdirSync(join(dir, 'releases'), { recursive: true }).map(String).sort();

const empty: Partial<Adapter> = { normalize: () => ({ areas: [], observations: [], evidence: [] }) };
const invalid: Partial<Adapter> = {
  normalize: (rows, snapshots) => ({ ...pinned(csv).normalize(rows, snapshots), evidence: [] }),
};

test('publishes first, then leaves the releases folder alone on a rerun', async (t) => {
  const dir = temp(t);
  const first = await run(dir, csv);
  assert.equal(first.results[0].status, 'published');
  assert.equal(first.results[0].records, 2);
  assert.deepEqual(first.results[0].snapshotIds, [`psgc-mirror-${sha(csv).slice(0, 12)}`]);
  assert.equal(readCurrent(dir)?.release.version, first.version);
  const [entry] = readCurrent(dir)!.release.datasets;
  assert.equal(entry.sources[0].landingUrl, psgcMirror.source.landingUrl);
  assert.equal(entry.snapshots[0].id, first.results[0].snapshotIds[0]);
  assert.equal(entry.snapshots[0].retrievedAt, new Date(Date.UTC(2026, 0, day)).toISOString());
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')), first);

  const before = files(dir);
  const second = await run(dir, csv);
  assert.equal(second.results[0].status, 'unchanged');
  assert.equal(second.version, first.version);
  assert.deepEqual(files(dir), before);

  const third = await ingest({ dir, adapters: [pinned(csv)], net: serve(csv, 304) });
  assert.equal(third.results[0].status, 'unchanged');
});

test('500, empty, schema-invalid, drift and pin mismatch each keep current', async (t) => {
  const dir = temp(t);
  const { version } = await run(dir, csv);
  const cases: [() => Promise<Report>, string, string][] = [
    [() => ingest({ dir, adapters: [pinned(csv)], net: serve(csv, 500) }), 'failed', 'fetch'],
    [() => run(dir, csv, empty), 'quarantined', 'validate'],
    [() => run(dir, csv, invalid), 'quarantined', 'validate'],
    [() => run(dir, changed), 'quarantined', 'validate'],
    [() => run(dir, csv, { discover: () => [{ ...target, sha256: 'f'.repeat(64) }] }), 'quarantined', 'fetch'],
  ];
  for (const [start, status, stage] of cases) {
    const report = await start();
    const [result] = report.results;
    assert.deepEqual([result.status, result.stage], [status, stage], result.reasons.join('; '));
    assert.equal(report.version, version);
  }
  assert.equal(readCurrent(dir)?.release.version, version);
});

test('quarantines the candidate, and accept publishes drift but not empty', async (t) => {
  const dir = temp(t);
  await run(dir, csv);
  const [held] = (await run(dir, changed)).results;
  assert.ok(held.fingerprint);
  const file = join(dir, 'quarantine', 'population-2024', `${held.fingerprint}.json`);
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')).reasons, held.reasons);
  assert.doesNotMatch(readFileSync(join(dir, 'report.json'), 'utf8'), /473729|473728/);
  assert.equal((await run(dir, changed, {}, 'f'.repeat(64))).results[0].status, 'quarantined');
  assert.equal((await run(dir, changed, {}, held.fingerprint)).results[0].status, 'published');

  const [none] = (await run(dir, changed, empty)).results;
  assert.ok(none.fingerprint);
  assert.equal((await run(dir, changed, empty, none.fingerprint)).results[0].status, 'quarantined');
});

test('one of two adapters fails and is carried forward', async (t) => {
  const dir = temp(t);
  const other = (body: string): Adapter =>
    pinned(body, {
      id: 'other',
      source: { ...psgcMirror.source, id: 'other-source' },
    });
  const first = await ingest({ dir, adapters: [pinned(csv), other(csv)], net: serve(csv), now: new Date(0) });
  const kept = readCurrent(dir)?.datasets.get('other');
  const second = await ingest({
    dir,
    adapters: [
      pinned(changed, { maxDrift: 1 }),
      {
        ...other(csv),
        discover: () => {
          throw new Error('boom');
        },
      },
    ],
    net: serve(changed),
    now: new Date(1),
  });
  assert.deepEqual(
    second.results.map((r) => [r.status, r.stage]),
    [
      ['published', null],
      ['failed', 'discover'],
    ],
  );
  assert.notEqual(second.version, first.version);
  assert.deepEqual(readCurrent(dir)?.datasets.get('other'), kept);
});

test('a rights downgrade withdraws public data even when the run is refused or fails', async (t) => {
  const rights = { ...psgcMirror.rights, status: 'unverified' as const, note: 'Synthetic downgrade' };
  const runs: [string, number, string, string][] = [
    ['drift', 200, changed, 'quarantined'],
    ['failed fetch', 500, csv, 'failed'],
  ];
  for (const [what, status, body, expected] of runs) {
    const dir = temp(t);
    const first = await run(dir, csv, { rights: { ...psgcMirror.rights, status: 'permitted', note: null } });
    assert.ok(readCurrent(dir)?.release.datasets[0].files.length, what);

    const report = await ingest({ dir, adapters: [pinned(body, { rights })], net: serve(body, status) });
    assert.equal(report.results[0].status, expected, what);
    assert.notEqual(report.version, first.version, what);
    assert.equal(readCurrent(dir)?.release.version, report.version, what);
    assert.deepEqual(readCurrent(dir)?.release.datasets[0].rights, rights, what);
    assert.deepEqual(readCurrent(dir)?.release.datasets[0].files, [], what);
    assert.deepEqual(readdirSync(join(dir, 'releases', report.version!, 'public')), ['release.json'], what);
  }
});

test('a scheduled run withdraws a downgraded dataset it does not run', async (t) => {
  const dir = temp(t);
  await run(dir, csv, { rights: { ...psgcMirror.rights, status: 'permitted', note: null } });
  const at = new Date().toISOString();
  const checks = Object.fromEntries(adapters.map((a) => [a.id, { at, status: 'published' }]));
  writeFileSync(join(dir, 'report.json'), JSON.stringify({ checks }));
  const scheduledRun = (): void => {
    execFileSync('node', ['pipeline/cli.ts', 'ingest', '--scheduled'], { env: { ...process.env, BILO_DATA_DIR: dir } });
  };
  const before = readCurrent(dir)!.release.version;

  scheduledRun();
  const { release } = readCurrent(dir)!;
  assert.notEqual(release.version, before);
  assert.deepEqual(release.datasets[0].files, []);
  assert.equal(release.datasets[0].rights.status, 'unverified');

  scheduledRun();
  assert.equal(readCurrent(dir)!.release.version, release.version);
});

test('quarantines a bundle that was rolled back', async (t) => {
  const dir = temp(t);
  const { version } = await run(dir, csv);
  await run(dir, changed, { maxDrift: 1 });
  assert.equal(rollback(dir), version);
  const [result] = (await run(dir, changed, { maxDrift: 1 })).results;
  assert.equal(result.status, 'quarantined');
  assert.match(result.reasons.join(), /rolled back/);
});

test('writes no release when the current one cannot be read', async (t) => {
  const dir = temp(t);
  const { version } = await run(dir, csv);
  rmSync(join(dir, 'releases', version ?? '', 'public', 'population-2024.json'), { force: true });
  rmSync(join(dir, 'releases', version ?? '', 'private'), { recursive: true });
  await assert.rejects(run(dir, changed, { maxDrift: 1 }));
  assert.deepEqual(readdirSync(join(dir, 'releases')), [version]);
  assert.equal(existsSync(join(dir, 'quarantine')), false);
});

test('drift reports counts, changed observations and totals', () => {
  const records = pinned(csv).normalize(pinned(csv).parse([{ body: Buffer.from(csv) } as never]), [
    { id: 's', url: 'https://example.org/a' } as never,
  ]);
  assert.deepEqual(drift(records, records, 0), []);
  const fewer = { ...records, areas: records.areas.slice(1), observations: records.observations.slice(1) };
  assert.equal(drift(records, fewer, 0).length, 4);
  assert.deepEqual(drift(records, fewer, 1), []);
  const zero = {
    ...records,
    observations: records.observations.map((o) => ({
      ...o,
      measure: { state: 'reported' as const, unit: 'persons' as const, value: 0 },
    })),
  };
  assert.match(drift(zero, records, 1000).join(), /total/);
});

const geometry = (text: string, features = 1, name = 'shapes'): Partial<Adapter> => ({
  normalize: (rows, snapshots) => ({
    ...pinned(csv).normalize(rows, snapshots),
    layers: [{ name, features, text }],
  }),
});
const geometryOnly = (text: string): Partial<Adapter> => ({
  normalize: () => ({ areas: [], observations: [], evidence: [], layers: [{ name: 'shapes', features: 3, text }] }),
});

test('a geometry-only change is quarantined, and accept publishes it', async (t) => {
  const dir = temp(t);
  const first = await run(dir, csv, geometry('{"a":1}'));
  assert.equal(first.results[0].status, 'published');
  assert.equal((await run(dir, csv, geometry('{"a":1}'))).results[0].status, 'unchanged');

  const [held] = (await run(dir, csv, geometry('{"a":2}'))).results;
  assert.equal(held.status, 'quarantined');
  assert.deepEqual(held.reasons, ['layer changed: shapes']);
  const [renamed] = (await run(dir, csv, geometry('{"a":1}', 1, 'other'))).results;
  assert.deepEqual(renamed.reasons.sort(), ['layer changed: other', 'layer changed: shapes']);
  assert.deepEqual((await run(dir, csv)).results[0].reasons, ['layer changed: shapes']);

  assert.equal((await run(dir, csv, geometry('{"a":2}'), held.fingerprint!)).results[0].status, 'published');
  assert.deepEqual(readCurrent(dir)?.datasets.get('population-2024')?.layers, { shapes: '{"a":2}' });
});

test('a layer alone counts as records, and empty is still refused', async (t) => {
  const dir = temp(t);
  const [only] = (await run(dir, csv, geometryOnly('{}'))).results;
  assert.deepEqual([only.status, only.records], ['published', 3]);
  for (const over of [empty, geometry('{}', 0), geometry('{}', 1, '../x')]) {
    const [result] = (await run(dir, csv, over)).results;
    assert.equal(result.status, 'quarantined');
    const [again] = (await run(dir, csv, over, result.fingerprint!)).results;
    if (over === empty) assert.deepEqual(again.reasons, ['no observations']);
    else assert.equal(again.status, 'quarantined');
  }
});

test('layers are carried forward, and a downgrade withdraws only the public copy', async (t) => {
  const dir = temp(t);
  const permitted = { ...psgcMirror.rights, status: 'permitted' as const, note: null };
  await run(dir, csv, { ...geometry('{}'), rights: permitted });
  await run(dir, csv, { ...geometry('{}'), rights: permitted, id: 'other' });
  assert.deepEqual(readCurrent(dir)?.datasets.get('population-2024')?.layers, { shapes: '{}' });

  const rights = { ...psgcMirror.rights, status: 'unverified' as const, note: 'Synthetic downgrade' };
  const report = await ingest({ dir, adapters: [pinned(csv, { rights })], net: serve(csv, 500) });
  const root = join(dir, 'releases', report.version!);
  assert.equal(existsSync(join(root, 'public/population-2024')), false);
  assert.ok(existsSync(join(root, 'public/other/shapes.geojson')));
  assert.ok(existsSync(join(root, 'private/population-2024/shapes.geojson')));
  assert.deepEqual(readCurrent(dir)?.datasets.get('population-2024')?.layers, { shapes: '{}' });
});

const dependent = (seen: string[][]): Adapter =>
  pinned(csv, {
    id: 'dependent',
    source: { ...psgcMirror.source, id: 'dependent-source' },
    areasFrom: 'population-2024',
    normalize: (rows, snapshots, registry) => {
      seen.push((registry ?? []).map((a) => a.id));
      const { observations, evidence } = pinned(csv).normalize(rows, snapshots);
      return { areas: [], observations, evidence: evidence.filter((e) => observations.some((o) => o.id === e.recordId)) };
    },
  });

test('a dependent adapter gets the areas of a registry published earlier in the same run', async (t) => {
  const dir = temp(t);
  const seen: string[][] = [];
  const report = await ingest({ dir, adapters: [pinned(csv), dependent(seen)], net: serve(csv) });
  assert.deepEqual(
    report.results.map((r) => r.status),
    ['published', 'published'],
  );
  assert.deepEqual(seen, [['iloilo-province', 'iloilo-city']]);
  assert.equal(JSON.parse(readCurrent(dir)!.datasets.get('dependent')!.bundle).areasFrom, 'population-2024');
});

test('without a released registry the dependent adapter fails at discover', async (t) => {
  const dir = temp(t);
  const [result] = (await ingest({ dir, adapters: [dependent([])], net: serve(csv) })).results;
  assert.deepEqual(
    [result.status, result.stage, result.reasons],
    ['failed', 'discover', ['area registry population-2024 is not released']],
  );
  assert.equal(readCurrent(dir), null);
});

test('follows next() and stops at 50 files', async (t) => {
  const dir = temp(t);
  let pages = 0;
  const endless: Partial<Adapter> = {
    discover: () => [{ ...target, sha256: null, next: () => `${target.url}?page=${++pages}` }],
  };
  const [result] = (await run(dir, csv, endless)).results;
  assert.deepEqual([result.status, result.stage], ['failed', 'fetch']);
  assert.match(result.reasons.join(), /50 files/);
  assert.equal(pages, 50);
});

test('a failed adapter keeps current and records the check; a partial run keeps other checks', async (t) => {
  const dir = temp(t);
  const other = pinned(csv, { id: 'other', source: { ...psgcMirror.source, id: 'other-source' } });
  const first = await ingest({ dir, adapters: [pinned(csv), other], net: serve(csv), now: new Date(0) });
  const at = new Date(0).toISOString();
  assert.deepEqual(first.checks, { 'population-2024': { at, status: 'published' }, other: { at, status: 'published' } });

  const second = await ingest({ dir, adapters: [pinned(csv)], net: serve(csv, 500), now: new Date(1) });
  assert.equal(second.version, first.version);
  assert.equal(readCurrent(dir)?.release.version, first.version);
  assert.deepEqual(readChecks(dir), {
    'population-2024': { at: new Date(1).toISOString(), status: 'failed' },
    other: { at, status: 'published' },
  });
});

test('every adapter has a cadence', () => {
  assert.deepEqual(Object.keys(EVERY_DAYS).sort(), adapters.map((a) => a.id).sort());
});

test('a scheduled run takes only permitted adapters that are due, failed or new', () => {
  const now = new Date('2026-03-01T00:00:00Z');
  const ago = (days: number, status: 'published' | 'failed' | 'quarantined' = 'published') => ({
    at: new Date(now.getTime() - days * 86_400_000).toISOString(),
    status,
  });
  const permitted = adapters.filter((a) => a.rights.status === 'permitted');
  const ids = (list: Adapter[]): string[] => list.map((a) => a.id);
  assert.ok(!ids(permitted).includes('population-2024'));
  assert.deepEqual(ids(scheduled(adapters, {}, now)), ids(permitted));

  const fresh = Object.fromEntries(adapters.map((a) => [a.id, ago(1)]));
  assert.deepEqual(scheduled(adapters, fresh, now), []);
  const checks = {
    ...fresh,
    boundaries: ago(88),
    'budget-gaa': ago(27),
    'budget-2027-proposed': ago(6),
    irrigation: ago(0, 'failed'),
    culture: ago(1, 'quarantined'),
  };
  assert.deepEqual(ids(scheduled(adapters, checks, now)), ['budget-gaa', 'budget-2027-proposed', 'irrigation']);
  assert.deepEqual(ids(scheduled(adapters, fresh, now, 'f'.repeat(64))), ids(permitted));
});
