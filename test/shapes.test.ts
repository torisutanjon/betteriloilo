import assert from 'node:assert/strict';
import { test } from 'node:test';
import { areas, centre, diagonal, labels, spikes, TIERS, toShapes } from '../lib/shapes.ts';
import { inside } from '../pipeline/match-report.ts';

type Ring = [number, number][];
const square = (a: number, b: number): Ring => [[a, a], [b, a], [b, b], [a, b], [a, a]];
// A C open to the east: the middle of its bounds is in the notch.
const C: Ring = [[0, 0], [10, 0], [10, 2], [2, 2], [2, 8], [10, 8], [10, 10], [0, 10], [0, 0]];

test('centre is inside a C shape', () => {
  assert.ok(inside(centre([[C]]), [[C]]));
});

test('centre is inside a shape with a hole', () => {
  const holed = [[square(0, 10), square(2, 8)]];
  assert.ok(inside(centre(holed), holed));
});

test('centre takes the largest polygon', () => {
  const two = [[square(20, 21)], [square(0, 10)]];
  assert.deepEqual(centre(two), [5, 5]);
});

test('toShapes makes Polygon and MultiPolygon alike', () => {
  const properties = { psgc: '0603043000', name: 'A' };
  const ring = square(0, 1);
  assert.deepEqual(
    toShapes([
      { properties, geometry: { type: 'Polygon', coordinates: [ring] } },
      { properties, geometry: { type: 'MultiPolygon', coordinates: [[ring]] } },
    ]).map((s) => s.polygons),
    [[[ring]], [[ring]]],
  );
});

test('spikes stacks narrowing tiers around the centre', () => {
  const shape = { psgc: '0603043001', name: 'A', polygons: [[square(59, 61)]] };
  const { features } = spikes([shape], 1000);
  assert.equal(features.length, TIERS);
  const span = (i: number, axis: 0 | 1): number => {
    const g = features[i].geometry as GeoJSON.Polygon;
    const values = g.coordinates[0].map((p) => p[axis]);
    return Math.max(...values) - Math.min(...values);
  };
  features.forEach((f, i) => {
    assert.equal(f.properties?.psgc, shape.psgc);
    assert.equal(f.properties?.foot, i / TIERS);
    assert.equal(f.properties?.at, (i + 0.5) / TIERS);
    if (i > 0) {
      assert.equal(f.properties?.foot, features[i - 1].properties?.top);
      assert.ok(span(i, 1) < span(i - 1, 1));
    }
  });
  // A hexagon with vertices east and west: width 2r, height sqrt(3)r.
  const ratio = span(0, 0) / ((span(0, 1) * 2) / Math.sqrt(3));
  assert.ok(Math.abs(ratio - 1 / Math.cos((60 * Math.PI) / 180)) < 1e-6);
});

test('areas keeps psgc and name', () => {
  const shape = { psgc: '0603043001', name: 'A', polygons: [[square(0, 1)]] };
  assert.deepEqual(areas([shape]).features[0].properties, { psgc: shape.psgc, name: 'A' });
});

test('diagonal is in metres', () => {
  assert.ok(Math.abs(diagonal([0, -0.5, 0, 0.5]) - 111320) < 1);
});

test('one label point per shape, however many islands it has', () => {
  const shapes = [{ psgc: '1', name: 'Carles', polygons: [[square(0, 1)], [square(5, 9)], [square(20, 21)]] }];
  const { features } = labels(shapes);
  assert.equal(features.length, 1);
  assert.deepEqual(features[0].geometry, { type: 'Point', coordinates: [7, 7] });
  assert.deepEqual(features[0].properties, { psgc: '1', name: 'Carles' });
});
