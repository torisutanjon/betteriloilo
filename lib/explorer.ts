// The state of the map explorer, as kept in its URL.
import { LATEST, METRICS, YEARS } from './town.ts';
import type { Metric } from './town.ts';

export const LAYERS = [
  'barangays',
  'culture',
  'terminals',
  'roads',
  'flood-100yr',
  'landslide',
  'storm-surge-ssa4',
] as const;

export type State = {
  layers: (typeof LAYERS)[number][];
  year: string;
  place: string | null;
  metric: Metric;
  barangay: string | null;
};

const HAZARDS = ['flood-100yr', 'landslide', 'storm-surge-ssa4'] as const;
export const isHazard = (layer: string): layer is (typeof HAZARDS)[number] =>
  (HAZARDS as readonly string[]).includes(layer);

// Unknown values are dropped, and only one hazard is kept.
export function parseState(query: string, places: string[]): State {
  const params = new URLSearchParams(query);
  const asked = params.get('layers')?.split(',') ?? [];
  const known = LAYERS.filter((l) => asked.includes(l));
  const hazard = known.find(isHazard);
  const year = params.get('year');
  const asksPlace = params.get('place');
  const place = asksPlace !== null && places.includes(asksPlace) ? asksPlace : null;
  const barangay = params.get('barangay');
  return {
    layers: known.filter((l) => !isHazard(l) || l === hazard),
    year: year !== null && (year === 'all' || YEARS.includes(year)) ? year : LATEST,
    place,
    metric: METRICS.find((m) => m === params.get('metric')) ?? 'money',
    // A barangay's code starts with its town's first 7 digits.
    barangay:
      place && barangay && /^\d{10}$/.test(barangay) && barangay !== place && barangay.slice(0, 7) === place.slice(0, 7)
        ? barangay
        : null,
  };
}

export function toQuery(state: State): string {
  const parts = [
    state.layers.length > 0 && `layers=${LAYERS.filter((l) => state.layers.includes(l)).join(',')}`,
    state.place && `place=${encodeURIComponent(state.place)}`,
    state.barangay && `barangay=${encodeURIComponent(state.barangay)}`,
    state.metric !== 'money' && `metric=${state.metric}`,
    state.year !== LATEST && `year=${encodeURIComponent(state.year)}`,
  ].filter(Boolean);
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}
