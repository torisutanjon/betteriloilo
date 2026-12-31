// Server only: the released facilities, by category.
import { z } from 'zod';
import { FACILITIES, Place } from '../pipeline/adapters/osm.ts';
import type { Category } from '../pipeline/adapters/osm.ts';
import { readLayers } from './layers.ts';
import type { Release } from './schemas.ts';

const Point = z.object({ coordinates: z.tuple([z.number(), z.number()]), approximate: z.boolean().optional() });

export type Facility = Place & { category: Category } & z.infer<typeof Point>;

export function readFacilities(dir: string): { dataset: Release['datasets'][number]; facilities: Facility[] } | null {
  const data = readLayers(dir, 'facilities', Place);
  if (!data) return null;
  const facilities = FACILITIES.flatMap((category) =>
    (data.layers[category] ?? []).map(({ properties, geometry }) => ({
      ...properties,
      ...Point.parse(geometry),
      category,
    })),
  );
  return { dataset: data.dataset, facilities };
}
