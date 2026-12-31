// Server only: the released earthquakes, oldest first.
import { z } from 'zod';
import { readLayers } from '../../lib/layers.ts';
import type { Release } from '../../lib/schemas.ts';
import { Quake } from '../../pipeline/adapters/earthquakes.ts';

const Point = z.object({ coordinates: z.tuple([z.number(), z.number()]) });

export function readQuakes(
  dir: string,
): { dataset: Release['datasets'][number]; events: (Quake & { at: [number, number] })[] } | null {
  const data = readLayers(dir, 'earthquakes', Quake);
  if (!data) return null;
  const events = data.layers.earthquakes.map(({ properties, geometry }) => ({
    ...Quake.parse(properties),
    at: Point.parse(geometry).coordinates,
  }));
  return { dataset: data.dataset, events };
}
