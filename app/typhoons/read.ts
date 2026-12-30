// Server only: the released storm tracks, oldest first, cut down to what the pages use.
import { z } from 'zod';
import { readLayers } from '../../lib/layers.ts';
import { kmToTrack, REGION } from '../../lib/region.ts';
import type { Release } from '../../lib/schemas.ts';
import { Track } from '../../pipeline/adapters/typhoons.ts';

// `date` and `wind` are those of the fixes inside REGION.
export type Storm = { sid: string; name: string | null; date: string; wind: number | null; line: [number, number][] };

const Line = z.object({ coordinates: z.array(z.tuple([z.number(), z.number()])).min(2) });

const TOLERANCE_KM = 2;

// Douglas-Peucker: drops the points that lie within the tolerance of the line drawn without them.
function simplify(line: [number, number][]): [number, number][] {
  const ends: [number, number][] = [line[0], line[line.length - 1]];
  const off = line.map((point) => kmToTrack(point, ends));
  const worst = off.indexOf(Math.max(...off));
  if (off[worst] <= TOLERANCE_KM) return ends;
  return [...simplify(line.slice(0, worst + 1)), ...simplify(line.slice(worst)).slice(1)];
}

const inside = ([lon, lat]: [number, number]): boolean =>
  lon >= REGION.west && lon <= REGION.east && lat >= REGION.south && lat <= REGION.north;

export function readTyphoons(dir: string): { dataset: Release['datasets'][number]; storms: Storm[] } | null {
  const data = readLayers(dir, 'typhoons', Track);
  if (!data) return null;
  const hundredths = (n: number): number => Math.round(n * 100) / 100;
  const storms = data.layers.typhoons.map(({ properties, geometry }) => {
    const { sid, name, times, winds } = Track.parse(properties);
    const line = Line.parse(geometry).coordinates;
    const here = line.flatMap((point, i) => (inside(point) ? [i] : []));
    const recorded = here.flatMap((i) => winds[i] ?? []);
    return {
      sid,
      name: name === 'UNNAMED' ? null : name,
      date: times[here[0] ?? 0],
      wind: recorded.length ? Math.max(...recorded) : null,
      line: simplify(line).map(([lon, lat]): [number, number] => [hundredths(lon), hundredths(lat)]),
    };
  });
  return { dataset: data.dataset, storms: storms.sort((a, b) => Date.parse(a.date) - Date.parse(b.date)) };
}
