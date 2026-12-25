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
  return psgcMirror.normalize(psgcMirror.parse([raw]), [snapshot]);
};

test('reproduces the population fixture from the CSV', () => {
  const got = run(csv);
  assert.deepEqual(got.areas, expected.areas);
  assert.deepEqual(got.observations, swap(expected.observations));
  // The fixture leaves observation originalValue null; the adapter keeps the raw string.
  const strip = (e: Bundle['evidence'][number]): object => ({ ...e, originalValue: undefined });
  assert.deepEqual(got.evidence.map(strip), swap(expected.evidence).map(strip));
  assert.deepEqual(
    got.evidence.map((e) => e.originalValue),
    ['0603000000', '0631000000', '2082616', '473728'],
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
    assert.equal(got.evidence[3].originalValue, value || null);
  }
});
