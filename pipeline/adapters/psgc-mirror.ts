import type { Area, Bundle } from '../../lib/schemas.ts';
import type { Adapter } from '../types.ts';

export type Row = { code: string; name: string; population: string };

const REVISION = '958e44cf67532cc687adaab37c71a1f7d27ae153';
const URL = `https://raw.githubusercontent.com/faeldon/philippines-psgc-shapefiles/${REVISION}/data/psgc/2026-3q/psgc.csv`;

const AREAS: { code: string; id: string; name: string; type: Area['type'] }[] = [
  { code: '0603000000', id: 'iloilo-province', name: 'Iloilo Province', type: 'province' },
  { code: '0631000000', id: 'iloilo-city', name: 'City of Iloilo', type: 'highly_urbanized_city' },
];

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
  coverage: 'Iloilo Province and the City of Iloilo, reported separately',
  gaps: ['No municipality or barangay figures', 'Guimaras is not included'],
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

  normalize(rows, [snapshot]) {
    const found = AREAS.map((area) => {
      const matches = rows.filter((r) => r.code === area.code);
      if (matches.length !== 1) throw new Error(`expected exactly one row for ${area.code}, got ${matches.length}`);
      return { area, raw: matches[0].population };
    });
    const evidence = (recordId: string, field: string, code: string, value: string): Bundle['evidence'][number] => ({
      recordId,
      field,
      snapshotId: snapshot.id,
      url: snapshot.url,
      locator: `row ${code}`,
      originalId: null,
      originalValue: value.trim() ? value : null,
      verification: 'unverified',
    });
    const observationId = (id: string): string => `${id}-population-2024`;
    return {
      areas: found.map(({ area: { code, id, name, type } }) => ({
        id,
        name,
        type,
        parentId: null,
        psgc: { code, version: '2026-Q3', validFrom: null, validTo: null },
      })),
      observations: found.map(({ area, raw }) => {
        const value = raw.trim();
        const missing = value === '' || value === '#N/A';
        if (!missing && !/^\d+$/.test(value)) throw new Error(`population for ${area.code} is not a whole number`);
        return {
          id: observationId(area.id),
          areaId: area.id,
          metric: 'population',
          period: '2024-07-01',
          measure: missing
            ? { state: 'unavailable', unit: 'persons' }
            : { state: 'reported', unit: 'persons', value: Number(value) },
          snapshotId: snapshot.id,
          method: 'census',
          flags: [],
        };
      }),
      evidence: [
        ...found.map(({ area }) => evidence(area.id, '10-digit PSGC', area.code, area.code)),
        ...found.map(({ area, raw }) => evidence(observationId(area.id), '2024 Population', area.code, raw)),
      ],
    };
  },
};
