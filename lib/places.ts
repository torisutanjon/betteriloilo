// Server only: reads the live release from disk, from public/ and never private/.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { readLive } from '../pipeline/store.ts';
import { Area } from './schemas.ts';
import type { Release } from './schemas.ts';

const Position = z.tuple([z.number(), z.number()]);
const Rings = z.array(z.array(Position));
const Feature = z.object({
  type: z.literal('Feature'),
  properties: z.object({ psgc: z.string().regex(/^\d{10}$/), name: z.string(), type: Area.shape.type }),
  geometry: z.discriminatedUnion('type', [
    z.object({ type: z.literal('Polygon'), coordinates: Rings }),
    z.object({ type: z.literal('MultiPolygon'), coordinates: z.array(Rings) }),
  ]),
});
export type Feature = z.infer<typeof Feature>;

const Collection = z.object({ disclaimer: z.string().optional(), features: z.array(Feature) });

export type Places = {
  dataset: Release['datasets'][number];
  population: Release['datasets'][number] | null;
  areas: Area[];
  units: Feature[];
  disclaimer: string | null;
};

export function readPlaces(dir: string): Places | null {
  const release = readLive(dir);
  const dataset = release?.datasets.find((d) => d.id === 'boundaries');
  if (!release || !dataset || dataset.files.length === 0) return null;
  const read = (path: string): unknown =>
    JSON.parse(readFileSync(join(dir, 'releases', release.version, 'public', path), 'utf8'));
  const layers = ['municipalities', 'iloilo-city'].map((name) => Collection.parse(read(`boundaries/${name}.geojson`)));
  return {
    dataset,
    population: release.datasets.find((d) => d.id === 'population-2024') ?? null,
    areas: z.object({ areas: z.array(Area) }).parse(read('boundaries.json')).areas,
    units: layers.flatMap((l) => l.features),
    disclaimer: layers[0].disclaimer ?? null,
  };
}

const WIDTH = 800;

export function mapPaths(units: Feature[]): {
  viewBox: string;
  paths: { psgc: string; name: string; type: string; d: string }[];
  point: (position: [number, number]) => string;
} {
  const polygons = ({ geometry: g }: Feature): [number, number][][][] =>
    g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  const points = units.flatMap((u) => polygons(u).flat(2));
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // Equirectangular: a degree of longitude is shorter than one of latitude.
  const squeeze = Math.cos((((minY + maxY) / 2) * Math.PI) / 180);
  const scale = WIDTH / ((maxX - minX) * squeeze);
  const round = (n: number): number => Math.round(n * 100) / 100;
  const point = ([x, y]: [number, number]): string =>
    `${round((x - minX) * squeeze * scale)} ${round((maxY - y) * scale)}`;
  return {
    point,
    viewBox: `0 0 ${WIDTH} ${round((maxY - minY) * scale)}`,
    paths: units.map((u) => ({
      ...u.properties,
      d: polygons(u)
        .flat()
        .map((ring) => `M${ring.map(point).join('L')}Z`)
        .join(''),
    })),
  };
}

type Bounds = [number, number, number, number];

// The bounds of every unit for the jump controls, and the outer rings to cut out of a map mask.
export function unitShapes(units: Feature[]): {
  units: { psgc: string; name: string; bounds: Bounds }[];
  holes: [number, number][][];
} {
  const polygons = units.map(({ properties, geometry: g }) => ({
    ...properties,
    rings: g.type === 'Polygon' ? [g.coordinates] : g.coordinates,
  }));
  return {
    units: polygons
      .map(({ psgc, name, rings }) => {
        const points = rings.flat(2);
        const xs = points.map(([x]) => x);
        const ys = points.map(([, y]) => y);
        const bounds: Bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        return { psgc, name, bounds };
      })
      .toSorted((a, b) => a.name.localeCompare(b.name)),
    holes: polygons.flatMap(({ rings }) => rings.map((polygon) => polygon[0])),
  };
}
