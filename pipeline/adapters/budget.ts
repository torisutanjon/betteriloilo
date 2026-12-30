import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { BudgetLine, Measure, Rights, Stage } from '../../lib/schemas.ts';
import type { Adapter, Raw, Target } from '../types.ts';

const API = 'https://budget.bettergov.ph/api/v1';

type Place = 'iloilo-province' | 'iloilo-city' | null | 'outside';

// A name hyphenated onto another place is a road, not an area; "- Sta" and "- K0" are chainage.
const CHAINAGE = String.raw`(?!\s*[-–]\s*(?:[Ss][Tt][Aa]\b|[Kk]\d))`;
const notRoad = (pattern: RegExp, text: string, road: RegExp): boolean =>
  [...text.matchAll(pattern)].some((m) => !road.test(text.slice(m.index + m[0].length)));
const CITY_ROAD = new RegExp(String.raw`^${CHAINAGE}\s*[-–]\s*\p{Lu}`, 'u');
const NAME_ROAD = new RegExp(String.raw`^${CHAINAGE}[-–]\p{Lu}`, 'u');

export function place(text: string): Place {
  const clean = text.replace(/\b(Iloilo City|City of Iloilo),\s*Iloilo\b(?!\s+City|[-–])/gi, '$1');
  const found: Place[] = [];
  if (notRoad(/\b(?:Iloilo City|City of Iloilo)\b/gi, clean, CITY_ROAD)) found.push('iloilo-city');
  if (notRoad(/,\s*(?:Province of )?Iloilo\b(?!\s+City)/gi, clean, NAME_ROAD)) found.push('iloilo-province');
  if (
    notRoad(/,\s*(?:Antique|Capiz|Aklan|Guimaras|Negros Occidental)\b/gi, clean, NAME_ROAD) ||
    /,\s*Iloilo\s*&\s*Capiz\b/i.test(clean)
  )
    found.push('outside');
  return found.length === 1 ? found[0] : null;
}

const hash = (text: string): string => createHash('sha256').update(text).digest('hex').slice(0, 16);
const decode = (raw: Raw): unknown => JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw.body));

const centavos = (pesos: number): Measure => {
  const value = pesos * 100;
  if (!Number.isSafeInteger(value)) throw new Error(`${pesos} pesos is not a safe integer of centavos`);
  return { state: 'reported', unit: 'centavos', value };
};

const Money = { currency: z.literal('PHP'), scale: z.literal('pesos') };

const target = (url: string): Target => ({
  url,
  served: 'application/json',
  mime: 'application/json',
  sha256: null,
  upstreamRevision: null,
  published: null,
  maxBytes: 5_000_000,
});

const rights: Rights = { status: 'permitted', licence: 'CC BY 4.0', attribution: 'BetterGov.ph Budget API', note: null };

const source = (id: string): Adapter['source'] => ({
  id,
  organization: 'BetterGov.ph',
  landingUrl: 'https://budget.bettergov.ph/',
  termsUrl: null,
  access: 'api',
  status: 'verified',
  cadence: null,
});

const GAPS = [
  'Only records naming "Iloilo" are included',
  'The area is read from the text of the record; a line that does not name one area has none',
  'Records naming only a place outside Iloilo Province and the City of Iloilo are left out',
  'Do not sum the lines',
  'Some characters are garbled upstream',
];

// Names as the API gives them (/gaa/departments), read 2026-12-25.
const DEPARTMENTS: Record<string, string> = {
  '05': 'Department of Agriculture (DA)',
  '08': 'State Universities and Colleges (SUCs)',
  '14': 'Department of the Interior and Local Government (DILG)',
  '17': 'Department of National Defense (DND)',
  '18': 'Department of Public Works and Highways (DPWH)',
  '26': 'Other Executive Offices (OEOs)',
  '35': 'Budgetary Support to Government Corporations (BSGC)',
  '38': 'Department of Transportation (DOTr)',
};

const GaaPage = z.object({
  meta: z.object({ ...Money, department_id: z.string(), matched: z.number(), matched_amount: z.number() }),
  data: z.array(
    z.object({
      department_id: z.string(),
      fam_key: z.string().min(1),
      name: z.string(),
      years: z.record(z.string(), z.object({ count: z.int(), amount: z.number() })),
    }),
  ),
});
export type GaaRow = z.infer<typeof GaaPage>['data'][number] & { file: number };

export const budgetGaa: Adapter<GaaRow> = {
  id: 'budget-gaa',
  title: 'National budget lines, enacted 2020 to 2026',
  source: source('bettergov-gaa'),
  rights,
  period: '2020/2026',
  areasFrom: 'boundaries',
  coverage: 'Enacted national budget (GAA) lines naming Iloilo, from eight departments',
  gaps: [
    ...GAPS,
    'GAA lines have no page citation',
    'The source merges GAA lines by name',
    'A year with a zero amount is not listed',
    'Years are not comparable',
  ],
  maxDrift: 0,

  discover: () =>
    Object.keys(DEPARTMENTS).map((id) => {
      const url = `${API}/gaa/departments/${id}/programs?q=Iloilo&limit=500&year=2026`;
      return {
        ...target(url),
        next: (body: Buffer): string | null => {
          const { next_cursor: cursor } = z.object({ next_cursor: z.string().min(1).nullable() }).parse(JSON.parse(body.toString()));
          if (cursor === null) return null;
          const next = new URL(url);
          next.searchParams.set('cursor', cursor);
          return next.href;
        },
      };
    }),

  parse(raws) {
    const departments = new Map<string, { rows: Map<string, GaaRow>; matched: number; amount: number }>();
    raws.forEach((raw, file) => {
      const { meta, data } = GaaPage.parse(decode(raw));
      const department = departments.get(meta.department_id) ?? {
        rows: new Map<string, GaaRow>(),
        matched: meta.matched,
        amount: meta.matched_amount,
      };
      departments.set(meta.department_id, department);
      for (const row of data) department.rows.set(row.fam_key, { ...row, file });
    });
    return [...departments].flatMap(([id, { rows, matched, amount }]) => {
      const all = [...rows.values()];
      const sum = all.reduce((total, r) => total + (r.years['2026']?.amount ?? 0), 0);
      if (all.length !== matched) throw new Error(`department ${id}: ${all.length} rows, matched ${matched}`);
      if (sum !== amount) throw new Error(`department ${id}: 2026 sum differs from matched_amount`);
      return all;
    });
  },

  normalize(rows, snapshots) {
    const budgetLines = rows.flatMap((row): BudgetLine[] => {
      const areaId = place(row.name);
      if (areaId === 'outside') return [];
      const agency = DEPARTMENTS[row.department_id];
      if (agency === undefined) throw new Error(`unknown department ${row.department_id}`);
      const snapshot = snapshots[row.file];
      return Object.entries(row.years)
        .filter(([, { amount }]) => amount !== 0)
        .map(([year, { count, amount }]) => ({
          id: `gaa-${year}-${hash(row.fam_key)}`,
          year,
          title: row.name,
          agency,
          program: null,
          office: null,
          expenseClass: null,
          areaId,
          mergedLines: count,
          snapshotId: snapshot.id,
          url: snapshot.url,
          originalId: row.fam_key,
          amounts: [{ stage: 'gaa', measure: centavos(amount), url: null }],
        }));
    });
    return { areas: [], observations: [], evidence: [], budgetLines };
  },
};

const SLUGS = [
  'department-of-public-works-and-highways',
  'department-of-education',
  'department-of-agriculture',
  'department-of-environment-and-natural-resources',
  'department-of-health',
  'department-of-agrarian-reform',
  'department-of-trade-and-industry',
  'department-of-finance',
  'budgetary-support-to-government-corporations',
  'department-of-transportation',
  'state-universities-and-colleges',
];

const STAGES = ['nep', 'house', 'senate', 'bicam'] as const satisfies Stage[];

const BicamPage = z.object({
  meta: z.object({
    ...Money,
    fiscal_year: z.literal(2027),
    final: z.literal(true),
    source: z.literal('BICAM Report (H.B. No. 10858), the General Appropriations Act as enrolled'),
  }),
  next_cursor: z.null(),
  data: z.object({
    rows: z.array(
      z.object({
        id: z.string().min(1),
        kind: z.enum(['project', 'line']),
        agency: z.string(),
        headings: z.array(z.string()),
        title: z.string().nullish(),
        office: z.string().nullish(),
        expense_class: z.string().nullish(),
        nep_php: z.number(),
        house_php: z.number(),
        senate_php: z.number(),
        bicam_php: z.number(),
        pdf_pages: z.partialRecord(z.enum(STAGES), z.string().regex(/^https:\/\/budget-assets\.bettergov\.ph\//)).optional(),
      }),
    ),
  }),
});
export type BicamRow = z.infer<typeof BicamPage>['data']['rows'][number] & { file: number };

// Offices that serve more than one area are never read as one; projects are never assigned by office.
function areaOf({ kind, headings }: BicamRow, title: string): Place {
  if (kind === 'project') return place(title);
  const last = headings.at(-1) ?? '';
  if (/\b(PARO|PENRO)\b|customs/i.test(last)) return null;
  for (const heading of headings) {
    if (/^(Division of Iloilo City|Iloilo City District Engineering Office)$/i.test(heading)) return 'iloilo-city';
    if (/^(Division of Iloilo|Iloilo \d+(st|nd|rd|th) District Engineering Office)$/i.test(heading))
      return 'iloilo-province';
  }
  return place(last);
}

export const budgetProposed: Adapter<BicamRow> = {
  id: 'budget-2027-proposed',
  title: 'National budget 2027, proposal to bicameral report',
  source: source('bettergov-bicam'),
  rights,
  period: '2027',
  areasFrom: 'boundaries',
  coverage: 'FY2027 lines naming Iloilo (NEP, House, Senate and bicameral amounts), from eleven departments and groups',
  gaps: [...GAPS, 'The stages are versions of one budget: compare them, never add them'],
  maxDrift: 0,

  discover: () => SLUGS.map((slug) => target(`${API}/bicam/2027/departments/${slug}?q=Iloilo&limit=5000`)),

  parse: (raws) => raws.flatMap((raw, file) => BicamPage.parse(decode(raw)).data.rows.map((row) => ({ ...row, file }))),

  normalize(rows, snapshots) {
    const budgetLines = rows.flatMap((row): BudgetLine[] => {
      const title = row.title ?? row.headings.at(-1) ?? '';
      const areaId = areaOf(row, title);
      if (areaId === 'outside') return [];
      const snapshot = snapshots[row.file];
      return [
        {
          id: `fy2027-${hash(row.id)}`,
          year: '2027',
          title,
          agency: row.agency,
          program: row.headings.join(' > ') || null,
          office: row.office || null,
          expenseClass: row.expense_class || null,
          areaId,
          mergedLines: 1,
          snapshotId: snapshot.id,
          url: snapshot.url,
          originalId: row.id,
          amounts: STAGES.map((stage) => {
            const pesos = row[`${stage}_php`];
            const url = row.pdf_pages?.[stage] ?? null;
            const measure: Measure =
              pesos === 0 && url === null ? { state: 'not_applicable', unit: 'centavos' } : centavos(pesos);
            return { stage, measure, url };
          }),
        },
      ];
    });
    return { areas: [], observations: [], evidence: [], budgetLines };
  },
};
