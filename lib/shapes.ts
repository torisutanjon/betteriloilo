// Pure geometry for the 3D stage.
import type { Feature } from './places.ts';

type Ring = [number, number][];
export type Shape = { psgc: string; name: string; polygons: Ring[][] };

export function toShapes(
  features: { properties: { psgc: string; name: string }; geometry: Feature['geometry'] }[],
): Shape[] {
  return features.map(({ properties: { psgc, name }, geometry: g }) => ({
    psgc,
    name,
    polygons: g.type === 'Polygon' ? [g.coordinates] : g.coordinates,
  }));
}

// Twice the area of a closed ring, by the shoelace formula.
const area = (ring: Ring): number =>
  Math.abs(ring.slice(1).reduce((sum, [x, y], i) => sum + ring[i][0] * y - x * ring[i][1], 0));

// A point always inside: take the polygon with the largest outer ring, cut it at its middle latitude
// (even-odd over all its rings), return the middle of the widest piece.
export function centre(polygons: Ring[][]): [number, number] {
  const rings = polygons.reduce((best, next) => (area(next[0]) > area(best[0]) ? next : best));
  const ys = rings[0].map(([, y]) => y);
  const y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const cuts = rings
    .flatMap((ring) =>
      ring.slice(1).flatMap(([bx, by], i) => {
        const [ax, ay] = ring[i];
        return ay > y !== by > y ? [((bx - ax) * (y - ay)) / (by - ay) + ax] : [];
      }),
    )
    .toSorted((a, b) => a - b);
  let widest = 0;
  for (let i = 2; i < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > cuts[widest + 1] - cuts[widest]) widest = i;
  return [(cuts[widest] + cuts[widest + 1]) / 2, y];
}

export const TIERS = 12; // 3 per colour class
const METRES = 111320; // in one degree of latitude
const cosine = (latitude: number): number => Math.cos((latitude * Math.PI) / 180);

const collection = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({
  type: 'FeatureCollection',
  features,
});

// 12 stacked hexagons per shape, narrowing upward.
export function spikes(shapes: Shape[], radius: number): GeoJSON.FeatureCollection {
  return collection(
    shapes.flatMap(({ psgc, name, polygons }) => {
      const [x, y] = centre(polygons);
      return Array.from({ length: TIERS }, (_, i): GeoJSON.Feature => {
        const r = (radius * (1 - (0.85 * i) / TIERS)) / METRES;
        const ring = Array.from({ length: 7 }, (__, k) => {
          const angle = ((k % 6) * Math.PI) / 3;
          return [x + (r * Math.cos(angle)) / cosine(y), y + r * Math.sin(angle)];
        });
        return {
          type: 'Feature',
          properties: { psgc, name, foot: i / TIERS, top: (i + 1) / TIERS, at: (i + 0.5) / TIERS },
          geometry: { type: 'Polygon', coordinates: [ring] },
        };
      });
    }),
  );
}

// One label each: on the polygons themselves, MapLibre writes the name on every island.
export function labels(shapes: Shape[]): GeoJSON.FeatureCollection {
  return collection(
    shapes.map(({ psgc, name, polygons }) => ({
      type: 'Feature',
      properties: { psgc, name },
      geometry: { type: 'Point', coordinates: centre(polygons) },
    })),
  );
}

export function areas(shapes: Shape[]): GeoJSON.FeatureCollection {
  return collection(
    shapes.map(({ psgc, name, polygons }) => ({
      type: 'Feature',
      properties: { psgc, name },
      geometry: { type: 'MultiPolygon', coordinates: polygons },
    })),
  );
}

export function diagonal([west, south, east, north]: [number, number, number, number]): number {
  return Math.hypot((east - west) * cosine((south + north) / 2), north - south) * METRES;
}

type Padding = { top: number; right: number; bottom: number; left: number };
export type View = { center: [number, number]; zoom: number; bearing: number };

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

// MapLibre fits the corners of a box and ignores tilt. This fits the outline itself, with perspective.
export function fitView(
  points: [number, number][],
  width: number,
  height: number,
  pad: Padding,
  pitch: number,
  bearings: number[],
): View {
  const D = 1.5 * height; // MapLibre's default field of view
  const fw = width - pad.left - pad.right;
  const fh = height - pad.top - pad.bottom;
  const sin = Math.sin(radians(pitch));
  const tilt = Math.cos(radians(pitch));
  // Web Mercator, 0 to 1, y down.
  const world = points.map(([lng, lat]) => [
    (lng + 180) / 360,
    0.5 - Math.log(Math.tan(Math.PI / 4 + radians(lat) / 2)) / (2 * Math.PI),
  ]);
  const box = (of: number[][]): { x0: number; x1: number; y0: number; y1: number } => {
    const found = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const [x, y] of of) {
      found.x0 = Math.min(found.x0, x);
      found.x1 = Math.max(found.x1, x);
      found.y0 = Math.min(found.y0, y);
      found.y1 = Math.max(found.y1, y);
    }
    return found;
  };
  const views = bearings.map((bearing): View => {
    const cos = Math.cos(radians(bearing));
    const turn = Math.sin(radians(bearing));
    const turned = world.map(([x, y]) => [x * cos + y * turn, y * cos - x * turn]);
    const flat = box(turned);
    let cx = (flat.x0 + flat.x1) / 2;
    let cy = (flat.y0 + flat.y1) / 2;
    let k = Math.min(fw / (flat.x1 - flat.x0), fh / ((flat.y1 - flat.y0) * tilt));
    for (let i = 0; i < 30; i++) {
      const o = box(
        turned.map(([x, y]) => {
          const v = (y - cy) * k;
          const z = D / (D - v * sin);
          return [(x - cx) * k * z, v * tilt * z];
        }),
      );
      cx += ((o.x0 + o.x1) / 2 - (pad.left - pad.right) / 2) / k;
      cy += ((o.y0 + o.y1) / 2 - (pad.top - pad.bottom) / 2) / (k * tilt);
      k *= Math.min(fw / (o.x1 - o.x0), fh / (o.y1 - o.y0));
    }
    const x = cx * cos - cy * turn;
    const y = cx * turn + cy * cos;
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
    return { center: [x * 360 - 180, lat], zoom: Math.log2(k / 512), bearing };
  });
  return views.reduce((best, next) => (next.zoom > best.zoom ? next : best));
}
