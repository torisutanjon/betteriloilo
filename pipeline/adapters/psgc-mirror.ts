import type { Bundle } from '../../lib/schemas.ts';
import type { Adapter } from '../types.ts';

export type Row = { code: string; name: string; population: string };

const REVISION = '958e44cf67532cc687adaab37c71a1f7d27ae153';
const URL = `https://raw.githubusercontent.com/faeldon/philippines-psgc-shapefiles/${REVISION}/data/psgc/2026-3q/psgc.csv`;

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') field += text[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      rows.push([...row, field]);
      row = [];
      field = '';
    } else if (c !== '\r') field += c;
  }
  if (quoted) throw new Error('unterminated quote in CSV');
  if (field || row.length) rows.push([...row, field]);
  return rows;
}

export const psgcMirror: Adapter<Row> = {
  id: 'population-2024',
  title: 'Population, 2024 census',
  source: {
    id: 'psgc-mirror',
    organization: 'James Faeldon (mirror of PSA data)',
    landingUrl: 'https://github.com/faeldon/philippines-psgc-shapefiles',
    termsUrl: null,
    access: 'download',
    status: 'verified',
    cadence: null,
  },
  rights: {
    status: 'unverified',
    licence: 'MIT (mirror); PSA population terms not verified',
    attribution:
      'Population: Philippine Statistics Authority, 2024 Census of Population (as of 1 July 2024), via the philippines-psgc-shapefiles mirror (MIT).',
    note: 'PSA population terms not verified',
  },
  period: '2024-07-01',
  areasFrom: 'boundaries',
  coverage:
    'Iloilo Province, its municipalities, component city and barangays; the City of Iloilo and its barangays, reported separately',
  gaps: [
    'PSA terms not verified',
    'Values not yet checked against the PSA publication',
    'Fuentes (Banate) is listed as "Fuentes*" with 0; the mark is not explained',
    'Guimaras is not included',
  ],
  maxDrift: 0,

  discover: () => [
    {
      url: URL,
      served: 'text/plain',
      mime: 'text/csv',
      sha256: '83cbac96063b9227994b5fd17f791a3ac9ddac76427b3b01c3fe5a2a9f2f796b',
      upstreamRevision: REVISION,
      published: '2026-Q3',
      maxBytes: 5_000_000,
    },
  ],

  parse(raws) {
    const [header = [], ...body] = parseCsv(new TextDecoder('utf-8', { fatal: true }).decode(raws[0].body));
    const column = (name: string): number => {
      const i = header.indexOf(name);
      if (i < 0) throw new Error(`missing CSV column: ${name}`);
      return i;
    };
    const code = column('10-digit PSGC');
    const name = column('Name');
    const population = column('2024 Population');
    return body.map((r) => ({ code: r[code] ?? '', name: r[name] ?? '', population: r[population] ?? '' }));
  },

  normalize(rows, [snapshot], registry = []) {
    const byCode = new Map<string, Row[]>();
    for (const row of rows) {
      const same = byCode.get(row.code);
      if (same) same.push(row);
      else byCode.set(row.code, [row]);
    }
    const found = registry.map((area) => {
      const { code } = area.psgc;
      const matches = byCode.get(code) ?? [];
      if (matches.length !== 1) throw new Error(`expected exactly one row for ${code}, got ${matches.length}`);
      const raw = matches[0].population;
      const text = raw.trim();
      const missing = text === '' || text === '#N/A';
      if (!missing && !/^\d+$/.test(text)) throw new Error(`population for ${code} is not a whole number`);
      return { area, raw, value: missing ? null : Number(text) };
    });

    const children = new Map<string, (number | null)[]>();
    for (const { area, value } of found) {
      if (area.parentId === null) continue;
      const siblings = children.get(area.parentId);
      if (siblings) siblings.push(value);
      else children.set(area.parentId, [value]);
    }
    const unreconciled = new Set<string>();
    for (const { area, value } of found) {
      const parts = children.get(area.id);
      if (!parts) continue;
      if (value === null || parts.includes(null)) unreconciled.add(area.id);
      else if (parts.reduce<number>((sum, part) => sum + (part ?? 0), 0) !== value)
        throw new Error(`total of ${area.id} differs from the sum of its ${parts.length} areas`);
    }

    const observationId = (id: string): string => `${id}-population-2024`;
    return {
      areas: [],
      observations: found.map(({ area, value }) => ({
        id: observationId(area.id),
        areaId: area.id,
        metric: 'population',
        period: '2024-07-01',
        measure:
          value === null ? { state: 'unavailable', unit: 'persons' } : { state: 'reported', unit: 'persons', value },
        snapshotId: snapshot.id,
        method: 'census',
        flags: unreconciled.has(area.id) ? ['total-not-reconciled'] : [],
      })),
      evidence: found.map(
        ({ area, raw }): Bundle['evidence'][number] => ({
          recordId: observationId(area.id),
          field: '2024 Population',
          snapshotId: snapshot.id,
          url: snapshot.url,
          locator: `row ${area.psgc.code}`,
          originalId: null,
          originalValue: raw.trim() ? raw : null,
          verification: 'unverified',
        }),
      ),
    };
  },
};
