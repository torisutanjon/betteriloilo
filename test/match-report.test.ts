import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { BudgetLine } from '../lib/schemas.ts';
import { inside, nearDuplicates, pointIn, report } from '../pipeline/match-report.ts';
import type { Polygons } from '../pipeline/geo.ts';

test('coordinates are read from a title', () => {
  const point = [122.531192, 10.827642];
  assert.deepEqual(pointIn('Road, Cabatuan, Iloilo, 10.827642, 122.531192'), point);
  assert.deepEqual(pointIn('Road, Cabatuan, Iloilo (10.827642, 122.531192)'), point);
  assert.equal(pointIn('Road, Cabatuan, Iloilo - Sta. 2+942'), null);
});

const square = (x: number): Polygons[number] => [
  [
    [x, 0],
    [x + 1, 0],
    [x + 1, 1],
    [x, 1],
    [x, 0],
  ],
];

test('a point is inside its polygon', () => {
  assert.equal(inside([0.5, 0.5], [square(0)]), true);
  assert.equal(inside([1.5, 0.5], [square(0)]), false);
  assert.equal(inside([3.5, 0.5], [square(0), square(3)]), true);
});

const line = (id: string, title: string, year: string, centavos: number): BudgetLine =>
  ({ id, title, year, amounts: [{ stage: 'gaa', measure: { state: 'reported', unit: 'centavos', value: centavos } }] }) as
    BudgetLine;

test('near duplicates are paired, not merged', () => {
  const first = line('1', 'A  ( B )', '2025', 100);
  const second = line('2', 'A (B)', '2025', 200);
  assert.deepEqual(nearDuplicates([first, second]), [[first, second]]);
  assert.deepEqual(nearDuplicates([first, line('3', 'A (B)', '2024', 200)]), []);
});

test('nothing is reported without a release', () => {
  const dir = mkdtempSync(join(tmpdir(), 'match-report-'));
  try {
    assert.equal(report(dir), null);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
