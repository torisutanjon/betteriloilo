import { budgetGaa, budgetProposed } from './adapters/budget.ts';
import { boundaries } from './adapters/boundaries.ts';
import { hazards } from './adapters/hazard.ts';
import { irrigation } from './adapters/irrigation.ts';
import { culture, transport } from './adapters/osm.ts';
import { psgcMirror } from './adapters/psgc-mirror.ts';
import type { Allowed } from './fetch.ts';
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
];

// Registry first: an adapter with areasFrom needs that dataset.
export const adapters: Adapter[] = [boundaries, psgcMirror, budgetGaa, budgetProposed, irrigation, culture, transport, hazards];
