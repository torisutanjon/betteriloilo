// Builds tiny synthetic PMTiles v3 archives, split into the raws an adapter is given.
import { gzipSync } from 'node:zlib';
import type { Raw } from '../pipeline/types.ts';

type Entry = { id: number; run: number; length: number; offset: number };

const varints = (numbers: number[]): number[] =>
  numbers.flatMap((n) => {
    const bytes: number[] = [];
    for (; n >= 128; n = Math.floor(n / 128)) bytes.push((n % 128) | 128);
    return [...bytes, n];
  });

const directory = (entries: Entry[]): Buffer =>
  gzipSync(
    Buffer.from(
      varints([
        entries.length,
        ...entries.map((e, i) => e.id - (entries[i - 1]?.id ?? 0)),
        ...entries.map((e) => e.run),
        ...entries.map((e) => e.length),
        ...entries.map((e, i) =>
          i > 0 && e.offset === entries[i - 1].offset + entries[i - 1].length ? 0 : e.offset + 1,
        ),
      ]),
    ),
  );

// tiles: [tile id, run length, uncompressed body], sorted by id; all go in one leaf directory.
export function archive(tiles: [number, number, Buffer][]): Raw[] {
  let offset = 0;
  const bodies = tiles.map(([, , body]) => gzipSync(body));
  const leaf = directory(
    tiles.map(([id, run], i) => {
      const entry = { id, run, length: bodies[i].length, offset };
      offset += entry.length;
      return entry;
    }),
  );
  const root = directory([{ id: tiles[0][0], run: 0, length: leaf.length, offset: 0 }]);
  const header = Buffer.alloc(127);
  header.write('PMTiles');
  header[7] = 3;
  const dataOffset = 127 + root.length + leaf.length;
  [127, root.length, 127, 0, 127 + root.length, leaf.length, dataOffset, offset].forEach((n, i) =>
    header.writeBigUInt64LE(BigInt(n), 8 + i * 8),
  );
  header[97] = 2;
  header[98] = 2;
  const data = Buffer.concat(bodies);
  const raw = (body: Buffer, from: number): Raw =>
    ({ url: `https://example.org/a.pmtiles#bytes=${from}-${from + body.length - 1}`, body }) as Raw;
  return [raw(Buffer.concat([header, root, leaf]), 0), raw(data, dataOffset)];
}
