import assert from 'node:assert/strict';
import test from 'node:test';
import { tiles } from '../pipeline/pmtiles.ts';
import { archive } from './pmtiles-fixture.ts';

// Tile ids: 0 is zoom 0; 1 to 4 are zoom 1 along the Hilbert curve.
const raws = archive([
  [0, 1, Buffer.from('world')],
  [1, 1, Buffer.from('a')],
  [2, 2, Buffer.from('b')],
  [4, 1, Buffer.from('c')],
]);
const at = (z: number, from = raws): string[] => [...tiles(from, z)].map((t) => `${t.x},${t.y} ${t.body}`);

test('tiles of one zoom are placed along the Hilbert curve and gunzipped', () => {
  assert.deepEqual(at(0), ['0,0 world']);
  assert.deepEqual(at(1), ['0,0 a', '0,1 b', '1,1 b', '1,0 c']);
});

test('a tile not fully inside a fetched range is left out', () => {
  const [head, data] = raws;
  const [from, to] = data.url.split('=')[1].split('-').map(Number);
  const short = { ...data, url: `https://example.org/a.pmtiles#bytes=${from}-${to - 1}`, body: data.body.subarray(0, -1) };
  assert.deepEqual(at(1, [head, short]), ['0,0 a', '0,1 b', '1,1 b']);
});

test('another file is refused', () => {
  assert.throws(() => at(0, [{ ...raws[0], body: Buffer.alloc(200) }]), /PMTiles/);
});
