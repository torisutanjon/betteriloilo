// The state of the map explorer, as kept in its URL.
export const LAYERS = [
  'records',
  'barangays',
  'culture',
  'terminals',
  'roads',
  'flood-100yr',
  'landslide',
  'storm-surge-ssa4',
] as const;

export type State = { layers: (typeof LAYERS)[number][]; year: string | null; place: string | null };

const HAZARDS = ['flood-100yr', 'landslide', 'storm-surge-ssa4'] as const;
export const isHazard = (layer: string): layer is (typeof HAZARDS)[number] =>
  (HAZARDS as readonly string[]).includes(layer);

// Unknown values are dropped, and only one hazard is kept.
export function parseState(query: string, places: string[], years: string[]): State {
  const params = new URLSearchParams(query);
  const asked = params.get('layers')?.split(',') ?? [];
  const known = LAYERS.filter((l) => asked.includes(l));
  const hazard = known.find(isHazard);
  const year = params.get('year');
  const place = params.get('place');
  return {
    layers: known.filter((l) => !isHazard(l) || l === hazard),
    year: year !== null && years.includes(year) ? year : null,
    place: place !== null && places.includes(place) ? place : null,
  };
}

export function toQuery(state: State): string {
  const parts = [
    state.layers.length > 0 && `layers=${LAYERS.filter((l) => state.layers.includes(l)).join(',')}`,
    state.year && `year=${encodeURIComponent(state.year)}`,
    state.place && `place=${encodeURIComponent(state.place)}`,
  ].filter(Boolean);
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}
