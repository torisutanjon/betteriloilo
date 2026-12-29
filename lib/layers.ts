// Server only: reads a dataset's GeoJSON layers of the live release, from public/ and never private/.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { readLive } from '../pipeline/store.ts';
import { Layer } from './schemas.ts';
import type { Release } from './schemas.ts';

const Bundle = z.object({ layers: z.array(Layer) });

export function readLayers<T>(
  dir: string,
  id: string,
  props: z.ZodType<T>,
): { dataset: Release['datasets'][number]; layers: Record<string, { properties: T; geometry: unknown }[]> } | null {
  const release = readLive(dir);
  const dataset = release?.datasets.find((d) => d.id === id);
  if (!release || !dataset || dataset.files.length === 0) return null;
  const read = (path: string): unknown =>
    JSON.parse(readFileSync(join(dir, 'releases', release.version, 'public', path), 'utf8'));
  const Collection = z.object({ features: z.array(z.object({ properties: props, geometry: z.unknown() })) });
  const layers = Object.fromEntries(
    Bundle.parse(read(`${dataset.id}.json`)).layers.map(({ name }) => [
      name,
      Collection.parse(read(`${dataset.id}/${name}.geojson`)).features as { properties: T; geometry: unknown }[],
    ]),
  );
  return { dataset, layers };
}
