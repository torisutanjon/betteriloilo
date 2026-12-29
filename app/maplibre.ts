import { toShapes } from '../lib/shapes.ts';
import type { Shape } from '../lib/shapes.ts';

// Loads MapLibre in the browser and points it at its worker file.
export async function loadMapLibre(): Promise<typeof import('maplibre-gl')> {
  const maplibre = await import('maplibre-gl');
  maplibre.setWorkerUrl(new URL('../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).href);
  return maplibre;
}

const boundaries = new Map<string, Promise<Shape[]>>();

export function shapesIn(file: string): Promise<Shape[]> {
  let found = boundaries.get(file);
  if (!found) {
    found = fetch(`/data/public/boundaries/${file}.geojson`).then(async (response) => {
      if (!response.ok) throw new Error(`boundaries did not load: ${file}`);
      return toShapes(((await response.json()) as { features: Parameters<typeof toShapes>[0] }).features);
    });
    boundaries.set(file, found);
    // A failure is asked for again next time.
    found.catch(() => boundaries.delete(file));
  }
  return found;
}
