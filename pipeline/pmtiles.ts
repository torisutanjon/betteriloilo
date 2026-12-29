// Reads the tiles of one zoom out of byte ranges of a PMTiles v3 archive.
import { gunzipSync } from 'node:zlib';
import type { Raw } from './types.ts';

type Entry = { id: number; run: number; length: number; offset: number };

const gunzip = (body: Uint8Array): Buffer => gunzipSync(body, { maxOutputLength: 50_000_000 });

function directory(compressed: Uint8Array): Entry[] {
  const bytes = gunzip(compressed);
  let at = 0;
  const varint = (): number => {
    let value = 0;
    for (let scale = 1; ; scale *= 128) {
      if (at >= bytes.length) throw new Error('PMTiles directory is cut short');
      const byte = bytes[at++];
      value += (byte % 128) * scale;
      if (byte < 128) return value;
    }
  };
  const count = varint();
  if (count > bytes.length) throw new Error('PMTiles directory is cut short');
  let id = 0;
  const entries = Array.from({ length: count }, (): Entry => ({ id: (id += varint()), run: 0, length: 0, offset: 0 }));
  for (const e of entries) e.run = varint();
  for (const e of entries) e.length = varint();
  entries.forEach((e, i) => {
    const value = varint();
    e.offset = value === 0 && i > 0 ? entries[i - 1].offset + entries[i - 1].length : value - 1;
  });
  return entries;
}

// Position d along the Hilbert curve of a 2^z square.
function hilbert(z: number, d: number): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (let s = 1; s < 2 ** z; s *= 2) {
    const rx = Math.floor(d / 2) % 2;
    const ry = (d % 2) ^ rx;
    if (ry === 0) {
      if (rx === 1) [x, y] = [s - 1 - x, s - 1 - y];
      [x, y] = [y, x];
    }
    x += s * rx;
    y += s * ry;
    d = Math.floor(d / 4);
  }
  return { x, y };
}

// raws[0] = bytes 0..dataOffset-1 (header, root, metadata, leaf dirs, gzip); the rest are data ranges
export function* tiles(raws: Raw[], z: number): Generator<{ x: number; y: number; body: Buffer }> {
  const [head, ...ranges] = raws;
  const h = head.body;
  if (h.length < 127 || h.toString('latin1', 0, 7) !== 'PMTiles' || h[7] !== 3) throw new Error('not a PMTiles v3 file');
  if (h[97] !== 2 || h[98] !== 2) throw new Error('PMTiles compression is not gzip');
  const u64 = (at: number): number => Number(h.readBigUInt64LE(at));
  const [rootOffset, rootLength, leafOffset, dataOffset] = [u64(8), u64(16), u64(40), u64(56)];

  const slice = (offset: number, length: number): Buffer => {
    if (offset + length > h.length) throw new Error('PMTiles directory is outside the header range');
    return h.subarray(offset, offset + length);
  };
  const walk = (entries: Entry[], depth: number): Entry[] =>
    entries.flatMap((e) => {
      if (e.run > 0) return [e];
      if (depth === 3) throw new Error('PMTiles directories nest too deep');
      return walk(directory(slice(leafOffset + e.offset, e.length)), depth + 1);
    });

  const held = ranges.map(({ url, body }) => {
    const [, from] = /#bytes=(\d+)-\d+$/.exec(url) ?? [];
    if (from === undefined) throw new Error(`no byte range in ${url}`);
    return { from: Number(from), body };
  });

  const first = (4 ** z - 1) / 3;
  const end = first + 4 ** z;
  for (const e of walk(directory(slice(rootOffset, rootLength)), 0)) {
    if (e.id >= end || e.id + e.run <= first) continue;
    const start = dataOffset + e.offset;
    const range = held.find((r) => start >= r.from && start + e.length <= r.from + r.body.length);
    if (!range) continue;
    const body = gunzip(range.body.subarray(start - range.from, start - range.from + e.length));
    for (let id = Math.max(e.id, first); id < Math.min(e.id + e.run, end); id++)
      yield { ...hilbert(z, id - first), body };
  }
}
