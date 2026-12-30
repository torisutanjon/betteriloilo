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
