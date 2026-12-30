// Browser-safe: the area the hazard history pages cover, and distance on it.
export const REGION = { west: 121, south: 9, east: 124.5, north: 13 };
export const RADIUS_KM = 100;

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

// Haversine distance between two [longitude, latitude] points.
export function km([lon1, lat1]: [number, number], [lon2, lat2]: [number, number]): number {
  const h =
    Math.sin(radians(lat2 - lat1) / 2) ** 2 +
    Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(radians(lon2 - lon1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// Kilometres from a town to the nearest segment of a track, on a flat projection centred on the town.
export function kmToTrack([lon, lat]: [number, number], line: [number, number][]): number {
  const degree = radians(6371);
  const flat = line.map(([x, y]) => [(x - lon) * degree * Math.cos(radians(lat)), (y - lat) * degree]);
  const [first, ...rest] = flat;
  let previous = first;
  let nearest = Math.hypot(first[0], first[1]);
  for (const next of rest) {
    const [ax, ay] = previous;
    const [dx, dy] = [next[0] - ax, next[1] - ay];
    const along = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    nearest = Math.min(nearest, Math.hypot(ax + along * dx, ay + along * dy));
    previous = next;
  }
  return nearest;
}
