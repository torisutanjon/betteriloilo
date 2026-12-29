import assert from 'node:assert/strict';
import test from 'node:test';
import { dissolve, problems } from '../pipeline/geo.ts';
import type { Polygons, Position } from '../pipeline/geo.ts';

// Everything here is synthetic (made up for the tests).
// A counterclockwise square of side 0.1 degrees, x and y counted in squares.
const at = (x: number, y: number): Position => [(1220 + x) / 10, (105 + y) / 10];
const square = (x: number, y: number): Polygons => [[[at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x, y)]]];

const area = (polygons: Polygons): number =>
  polygons.reduce(
    (total, [ring]) =>
      total + ring.slice(1).reduce((sum, [x, y], i) => sum + (ring[i][0] * y - x * ring[i][1]) / 2, 0),
    0,
  );

test('a square passes', () => {
  assert.deepEqual(problems(square(0, 0)), []);
});

test('each broken ring is refused', () => {
  const [[ring]] = square(0, 0);
  const cases: [Position[], RegExp][] = [
    [[ring[0], [NaN, 10.5], ...ring.slice(2)], /non-finite/],
    [[ring[0], [125, 10.5], ...ring.slice(2)], /out of bounds/],
    [ring.slice(0, -1), /not closed/],
    [[ring[0], ring[1], ring[0]], /fewer than 4/],
    [[at(0, 0), at(1, 0), at(2, 0), at(0, 0)], /zero area/],
    [[...ring].reverse(), /clockwise/],
    [[at(0, 0), at(2, 0), at(0, 1), at(2, 2), at(0, 0)], /segments cross/],
  ];
  for (const [broken, reason] of cases) assert.match(problems([[broken]]).join(), reason);
  assert.match(problems([[ring, [...ring].reverse()]]).join(), /holes/);
  assert.match(problems([...square(0, 0), ...square(0.5, 0.5)]).join(), /segments cross/);
});

test('two adjacent squares dissolve to one ring with equal area', () => {
  const merged = dissolve([square(0, 0), square(1, 0)]);
  assert.equal(merged.length, 1);
  assert.deepEqual(problems(merged), []);
  assert.ok(Math.abs(area(merged) - area([...square(0, 0), ...square(1, 0)])) < 1e-9);
});

test('holes, corner contact and repeated edges are refused', () => {
  const around = [0, 1, 2].flatMap((x) => [0, 1, 2].filter((y) => x !== 1 || y !== 1).map((y) => square(x, y)));
  assert.throws(() => dissolve(around), /clockwise/);
  assert.throws(() => dissolve([square(0, 0), square(1, 1)]), /more than one/);
  assert.throws(() => dissolve([square(0, 0), square(0, 0)]), /duplicate/);
  assert.throws(() => dissolve([[[square(0, 0)[0][0].slice(0, -1)]]]), /broken/);
});
