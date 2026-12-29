import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseCsv, psgcMirror } from '../pipeline/adapters/psgc-mirror.ts';
import type { Raw } from '../pipeline/types.ts';
import { Bundle } from '../lib/schemas.ts';

const csv = readFileSync(new URL('fixtures/psgc-mirror.csv', import.meta.url), 'utf8');
const expected = Bundle.parse(
  JSON.parse(readFileSync(new URL('fixtures/population-2024.json', import.meta.url), 'utf8')),
);

const snapshot = { ...expected.snapshots[0], id: 'psgc-mirror-83cbac96063b' };
const swap = <T extends { snapshotId: string }>(rows: T[]): T[] => rows.map((r) => ({ ...r, snapshotId: snapshot.id }));

const run = (text: string | Buffer): ReturnType<typeof psgcMirror.normalize> => {
  const raw = { body: Buffer.from(text) } as Raw;
  return psgcMirror.normalize(psgcMirror.parse([raw]), [snapshot], expected.areas);
};

test('reproduces the population fixture from the CSV', () => {
  const got = run(csv);
  assert.equal(psgcMirror.areasFrom, 'boundaries');
  assert.deepEqual(got.areas, []);
  assert.deepEqual(got.observations, swap(expected.observations));
  // The fixture leaves observation originalValue null; the adapter keeps the raw string.
  const strip = (e: Bundle['evidence'][number]): object => ({ ...e, originalValue: undefined });
  const cited = expected.evidence.filter((e) => expected.observations.some((o) => o.id === e.recordId));
  assert.deepEqual(got.evidence.map(strip), swap(cited).map(strip));
  assert.deepEqual(
    got.evidence.map((e) => e.originalValue),
    ['2082616', '473728'],
  );
  assert.deepEqual(psgcMirror.source, expected.sources[0]);
  assert.deepEqual(psgcMirror.rights, expected.snapshots[0].rights);
  assert.equal(psgcMirror.discover()[0].url, expected.snapshots[0].url);
});

test('refuses a missing column, duplicate row, missing row and 1,234', () => {
  const lines = csv.trimEnd().split('\n');
  const last = lines.at(-1) ?? '';
  assert.throws(() => run(csv.replace('2024 Population', 'Population')), /2024 Population/);
  assert.throws(() => run(`${csv}${last}\n`), /exactly one row for 0631000000/);
  assert.throws(() => run(`${lines.slice(0, -1).join('\n')}\n`), /exactly one row for 0631000000/);
  assert.throws(() => run(csv.replace(',473728,', ',"1,234",')), /not a whole number/);
  assert.throws(() => run(Buffer.from([0xff])));
  assert.throws(() => parseCsv('a,"b'), /unterminated/);
});

test('reads blank and #N/A population as unavailable', () => {
  for (const value of ['', '#N/A']) {
    const got = run(csv.replace(',473728,', `,${value},`));
    assert.deepEqual(got.observations[1].measure, { state: 'unavailable', unit: 'persons' });
    assert.equal(got.evidence[1].originalValue, value || null);
  }
});

// Synthetic: a province, two towns with two barangays each, and a separate city.
const area = (id: string, code: number, parentId: string | null): Bundle['areas'][number] => ({
  id,
  name: id,
  type: id === 'prov' ? 'province' : id === 'city' ? 'highly_urbanized_city' : id.length === 2 ? 'municipality' : 'barangay',
  parentId,
  psgc: { code: String(code).padStart(10, '0'), version: '2026-Q3', validFrom: null, validTo: null },
});
const registry = [
  area('prov', 1, null),
  area('t1', 2, 'prov'),
  area('t2', 3, 'prov'),
  area('t1-a', 4, 't1'),
  area('t1-b', 5, 't1'),
  area('t2-a', 6, 't2'),
  area('t2-b', 7, 't2'),
  area('city', 8, null),
];
const counts = (values: (number | string)[]): ReturnType<typeof psgcMirror.normalize> =>
  psgcMirror.normalize(
    values.map((v, i) => ({ code: registry[i].psgc.code, name: registry[i].name, population: String(v) })),
    [snapshot],
    registry,
  );
const flagged = (got: ReturnType<typeof psgcMirror.normalize>): string[] =>
  got.observations.filter((o) => o.flags.includes('total-not-reconciled')).map((o) => o.areaId);

test('reconciles every total with the sum of its areas', () => {
  const got = counts([10, 3, 7, 1, 2, 3, 4, 100]);
  assert.equal(got.observations.length, 8);
  assert.deepEqual(flagged(got), []);
  assert.throws(() => counts([11, 3, 7, 1, 2, 3, 4, 100]), {
    message: 'total of prov differs from the sum of its 2 areas',
  });
  assert.throws(() => counts([10, 3, 7, 1, 9, 3, 4, 100]), {
    message: 'total of t1 differs from the sum of its 2 areas',
  });
});

test('flags only the parent of a blank area, and reports zero', () => {
  const got = counts([10, 3, 7, '', 2, 7, 0, 100]);
  assert.deepEqual(got.observations[3].measure, { state: 'unavailable', unit: 'persons' });
  assert.deepEqual(got.observations[6].measure, { state: 'reported', unit: 'persons', value: 0 });
  assert.deepEqual(flagged(got), ['t1']);
});

test('flags a blank parent whose children are all reported, without throwing', () => {
  const got = counts(['', 3, 7, 1, 2, 3, 4, 100]);
  assert.deepEqual(got.observations[0].measure, { state: 'unavailable', unit: 'persons' });
  assert.deepEqual(flagged(got), ['prov']);
});
