import { budgetGaa, budgetProposed } from './adapters/budget.ts';
import { boundaries } from './adapters/boundaries.ts';
import { earthquakes } from './adapters/earthquakes.ts';
import { hazards } from './adapters/hazard.ts';
import { irrigation } from './adapters/irrigation.ts';
import { culture, facilities, transport } from './adapters/osm.ts';
import { psgcMirror } from './adapters/psgc-mirror.ts';
import { typhoons } from './adapters/typhoons.ts';
import type { Allowed } from './fetch.ts';
import type { Check } from './store.ts';
import type { Adapter } from './types.ts';

// raw.githubusercontent.com/robots.txt was 404 on 2026-12-25.
export const allow: Allowed[] = [
  { prefix: 'https://raw.githubusercontent.com/faeldon/philippines-psgc-shapefiles/', intervalMs: 1000 },
  { prefix: 'https://raw.githubusercontent.com/faeldon/philippines-json-maps/', intervalMs: 1000 },
  // budget.bettergov.ph/robots.txt was Allow: / on 2026-12-25.
  { prefix: 'https://budget.bettergov.ph/api/v1/', intervalMs: 1000 },
  // flow.nia.gov.ph has no robots.txt (the app's HTML is returned) on 2026-12-29.
  { prefix: 'https://flow.nia.gov.ph/api/projects', intervalMs: 1000 },
  // huggingface.co/robots.txt was Allow: / on 2026-12-29; files redirect to the CDN, which has no robots.txt.
  { prefix: 'https://huggingface.co/datasets/bettergovph/', intervalMs: 1000 },
  { prefix: 'https://us.aws.cdn.hf.co/xet-bridge-us/', intervalMs: 1000 },
  // earthquake.usgs.gov/robots.txt was 404 on 2026-12-30.
  { prefix: 'https://earthquake.usgs.gov/fdsnws/event/1/query.csv', intervalMs: 1000 },
];

// Registry first: an adapter with areasFrom needs that dataset.
export const adapters: Adapter[] = [boundaries, psgcMirror, budgetGaa, budgetProposed, irrigation, culture, transport, facilities, hazards, earthquakes, typhoons];

// How often a scheduled run checks each source.
export const EVERY_DAYS: Record<string, number> = {
  boundaries: 90,
  'population-2024': 90,
  'budget-gaa': 28,
  'budget-2027-proposed': 7,
  irrigation: 7,
  culture: 28,
  transport: 28,
  facilities: 28,
  hazards: 90,
  earthquakes: 90,
  typhoons: 90,
};

// Only permitted sources: a scheduled run's data/ is uploaded where anyone can download it.
export function scheduled(all: Adapter[], checks: Record<string, Check>, now: Date, accept?: string): Adapter[] {
  const permitted = all.filter((a) => a.rights.status === 'permitted');
  if (accept !== undefined) return permitted;
  return permitted.filter(({ id }) => {
    const last = checks[id];
    // A day of slack, so a run that starts a little early still counts.
    return !last || last.status === 'failed' || (now.getTime() - Date.parse(last.at)) / 86_400_000 >= EVERY_DAYS[id] - 1;
  });
}
