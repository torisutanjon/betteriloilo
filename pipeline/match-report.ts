// Prints what the barangay matcher could not settle in the live release, as Markdown.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasMarker, isTown, normalise, townMoney } from '../lib/barangays.ts';
import type { TownLine, TownMoney } from '../lib/barangays.ts';
import { readBudget } from '../lib/budget.ts';
import { readPlaces } from '../lib/places.ts';
import type { Feature } from '../lib/places.ts';
import type { BudgetLine } from '../lib/schemas.ts';
import type { Polygons, Position } from './geo.ts';
import { dataDir, readLive } from './store.ts';

// A record of one reading of one release's matches, so it is not printed for any other.
const HAND_CHECK: Record<string, { digest: string; text: string }> = {
  '2026-12-29.4': {
    digest: '3f58bc876abfaf887fad4a500bcb1fc7ff79e98d0a424db4cc24db6665f4ce87',
    text: `An AI agent, not a person, read 131 one-barangay titles against the matched barangay on 2026-12-29, from an earlier set of 1,190 matches: all 56 with no marker, all 20 with coordinates outside it, and every 20th of the other 1,114 (55), in town name order then page order. 131 read, 0 wrong. A later review found hyphenated titles wrongly placed. The rule was then tightened, which only removed matches (3), leaving 1,187; the reading was not repeated. It is a sample, not an error rate for all lines. It checks the name against the title, not where the work is, and does not check lines left unplaced. On 2026-12-30 "Sta" and "Sto" without a dot were read as Santa and Santo, which added 3 matches (1,190); an AI agent read those 3, 0 wrong.`,
  },
};

// `matches` are `line-id:barangay-code` pairs of the one-barangay lines, in any order.
export function handCheck(version: string, matches: string[]): string {
  const digest = createHash('sha256').update([...matches].sort().join('\n')).digest('hex');
  const check = HAND_CHECK[version];
  return check?.digest === digest ? check.text : 'Not hand checked.';
}

// Titles write latitude first; GeoJSON wants longitude first.
export function pointIn(title: string): [number, number] | null {
  const found = /(?<![\d.])(1[01]\.\d{3,})\s*,\s*(12[1-3]\.\d{3,})/.exec(title);
  return found ? [Number(found[2]), Number(found[1])] : null;
}

// Even-odd ray cast, so holes count as outside.
export function inside([x, y]: [number, number], polygons: Polygons): boolean {
  const crosses = ([ax, ay]: Position, [bx, by]: Position): boolean =>
    ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax;
  return polygons.some(
    (rings) => rings.flatMap((ring) => ring.slice(1).filter((b, i) => crosses(ring[i], b))).length % 2 === 1,
  );
}

const enactedCentavos = (line: BudgetLine): number | undefined => {
  const measure = line.amounts.find((a) => a.stage === 'gaa')?.measure;
  return measure?.state === 'reported' ? measure.value : undefined;
};

export function nearDuplicates(lines: BudgetLine[]): BudgetLine[][] {
  const groups = new Map<string, BudgetLine[]>();
  for (const line of lines) {
    const key = `${line.year} ${normalise(line.title).replace(/[^a-z0-9]/g, '')}`;
    groups.set(key, [...(groups.get(key) ?? []), line]);
  }
  return [...groups.values()].filter((group) => new Set(group.map(enactedCentavos)).size > 1);
}

const pesos = (centavos: number): string => (centavos / 100).toLocaleString('en-US');
const list = (rows: string[]): string => (rows.length === 0 ? 'None.' : rows.join('\n'));
const table = (head: string[], rows: (string | number)[][]): string =>
  [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n');

type Placed = TownLine & { town: string };

const bullet = (l: Placed): string => {
  const names = l.barangays.map((b) => b.name).join(', ');
  return `- ${l.year} ${l.town}${names ? ` [${names}]` : ''} \`${l.id}\` ${l.title}`;
};

export function report(dir: string): string | null {
  const release = readLive(dir);
  const budget = readBudget(dir);
  const places = readPlaces(dir);
  if (!release || !budget || !places) return null;

  const path = join(dir, 'releases', release.version, 'public/boundaries/barangays.geojson');
  const { features } = JSON.parse(readFileSync(path, 'utf8')) as { features: Feature[] };
  const shapes = new Map(
    features.map(({ properties, geometry: g }) => [
      properties.psgc,
      g.type === 'Polygon' ? [g.coordinates] : g.coordinates,
    ]),
  );

  const towns: [string, TownMoney][] = places.areas
    .filter(isTown)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((town) => [town.name, townMoney(budget.lines, town, places.areas)]);
  const lines: Placed[] = towns.flatMap(([town, m]) => m.lines.map((l) => ({ ...l, town })));
  const two = new Map(towns.flatMap(([town, m]) => m.twoTowns.map((l) => [l.id, { ...l, town }])));
  const ones = lines.filter((l) => l.bucket === 'one');

  const located = ones.flatMap((l) => {
    const point = pointIn(l.title);
    return point ? [{ l, point, shape: shapes.get(l.barangays[0].code) }] : [];
  });
  const outside = located.filter((c) => c.shape && !inside(c.point, c.shape)).map((c) => c.l);
  const unshaped = located.filter((c) => !c.shape).length;

  const ids = new Set([...lines.map((l) => l.id), ...two.keys()]);
  const duplicates = nearDuplicates(budget.lines.filter((l) => ids.has(l.id)));

  const share = (n: number, of: number): string => (of === 0 ? '-' : `${Math.round((n / of) * 100)}%`);
  const count = (bucket: TownLine['bucket']): number => lines.filter((l) => l.bucket === bucket).length;

  return [
    '# Barangay matching',
    `Release \`${release.version}\`. Enacted lines, 2022 to 2026. Made by \`node pipeline/match-report.ts\`; how lines are placed is in [budget.md](../data-sources/budget.md#exception-totals-by-town-and-barangay).`,
    '## Hand check',
    handCheck(
      release.version,
      ones.map((l) => `${l.id}:${l.barangays[0].code}`),
    ),
    '## Lines per bucket',
    table(
      ['bucket', 'lines'],
      [
        ['one barangay', count('one')],
        ['several barangays', count('several')],
        ['barangay not stated', count('town')],
        ['all', lines.length],
        ['naming two towns, in no bucket', two.size],
      ],
    ),
    '## Towns',
    'Pesos, added up by BetterIloilo.',
    table(
      ['town', 'lines', 'one barangay', 'pesos, one', 'pesos, several', 'pesos, not stated'],
      towns.map(([name, { total, buckets }]) => [
        name,
        total.lines,
        share(buckets.one.lines, total.lines),
        pesos(buckets.one.centavos),
        pesos(buckets.several.centavos),
        pesos(buckets.town.centavos),
      ]),
    ),
    '## Coordinates outside the matched barangay',
    `${located.length} one-barangay lines have coordinates in the title; ${outside.length} fall outside the matched barangay, ${unshaped} have no shape to compare. Coordinates never place a line.`,
    list(outside.map(bullet)),
    '## Near duplicates',
    'Same year and title, different amount. Both are kept.',
    list(
      duplicates.map((group) =>
        group.map((l) => `- ${l.year} \`${l.id}\` ${pesos(enactedCentavos(l) ?? 0)} ${l.title}`).join('\n'),
      ),
    ),
    '## Lines naming two towns',
    list([...two.values()].map(bullet)),
    '## Marked but not placed',
    'A barangay is marked in the title, but the line is not placed in one.',
    list(lines.filter((l) => l.bucket === 'town' && hasMarker(l.title)).map(bullet)),
    '## One barangay, no marker',
    list(ones.filter((l) => !hasMarker(l.title)).map(bullet)),
  ].join('\n\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(report(dataDir) ?? 'No release.');
