import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import type { Bucket, TownLine } from '../lib/barangays.ts';
import { addUp, byYear, inYear, LATEST, shares, valueOf, YEARS } from '../lib/town.ts';
import type { TownFile } from '../lib/town.ts';

const barangays = [
  { code: '0990100001', name: 'A' },
  { code: '0990100002', name: 'B' },
];
const line = (year: string, centavos: number, bucket: Bucket, named: TownFile['barangays'] = []): TownLine => ({
  id: `${year}-${centavos}`,
  title: 'Synthetic road',
  agency: 'DPWH',
  year,
  centavos,
  mergedLines: 1,
  url: 'https://example.org/x',
  bucket,
  barangays: named,
});
const file: TownFile = {
  psgc: '0990100000',
  name: 'Synthetic',
  byTitle: true,
  credit: 'Synthetic, CC0',
  barangays,
  lines: [
    line('2026', 100, 'one', [barangays[0]]),
    line('2025', 200, 'several', barangays),
    line('2022', 400, 'town'),
    line('2022', 800, 'one', [barangays[1]]),
  ],
  twoTowns: [line('2024', 1600, 'town')],
};

test('the years add up to all years, in centavos and in each bucket', () => {
  assert.equal(LATEST, '2026');
  const all = addUp(file.lines, file.twoTowns, file.barangays);
  const years = YEARS.map((year) => {
    const { lines, twoTowns } = inYear(file, year);
    return addUp(lines, twoTowns, file.barangays);
  });
  const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);
  assert.equal(all.total.centavos, 1500);
  for (const metric of ['money', 'lines'] as const) {
    assert.equal(sum(years.map((y) => valueOf(y.total, metric))), valueOf(all.total, metric));
    for (const bucket of ['one', 'several', 'town'] as const)
      assert.equal(sum(years.map((y) => valueOf(y.buckets[bucket], metric))), valueOf(all.buckets[bucket], metric));
  }
  assert.equal(inYear(file, 'all'), file);
  assert.equal(inYear(file, '2024').twoTowns.length, 1);
  assert.equal(inYear(file, '2026').twoTowns.length, 0);
});

test('byYear always gives every year', () => {
  const rows = byYear(file.lines.slice(0, 1));
  assert.deepEqual(rows.map((r) => r.year), YEARS);
  assert.deepEqual(rows[4].buckets.one, { centavos: 100, lines: 1 });
  assert.deepEqual(rows[0].buckets.one, { centavos: 0, lines: 0 });
});

test('shares are of the largest value, and nothing stands on nothing', () => {
  assert.deepEqual(shares({ a: 50, b: 100 }), { a: 0.5, b: 1 });
  assert.deepEqual(shares({ a: 0 }), {});
  assert.deepEqual(shares({}), {});
});

test('the build writes one file of lines per town', () => {
  const towns = new URL('../.fixture-out/map/towns/', import.meta.url);
  const town = JSON.parse(readFileSync(new URL('0990100000.json', towns), 'utf8')) as TownFile;
  assert.equal(town.lines.length, 3);
  assert.equal(town.barangays.length, 3);
  assert.ok(town.credit.includes('CC BY 4.0'));
  assert.ok(!existsSync(new URL('0990000000.json', towns)));
  assert.equal(town.irrigation?.projects.length, 2);
  assert.ok(town.irrigation.credit.includes('Synthetic credit for irrigation'));
  const other = JSON.parse(readFileSync(new URL('0991000000.json', towns), 'utf8')) as TownFile;
  assert.equal(other.irrigation, undefined);
});
