import { z } from 'zod';
import type { Adapter } from '../types.ts';

const URL_ = 'https://flow.nia.gov.ph/api/projects?province=ILOILO&limit=200';
// The statement in the site's footer, read 2026-12-29.
const LICENCE = 'Public domain unless otherwise stated (statement on the NIA site)';
const CREDIT = 'National Irrigation Administration (NIA), NIA Flow';

const Pesos = z.number().nonnegative();
const Text = z.string().trim();

const Page = z.object({
  total: z.int(),
  rows: z.array(
    z.object({
      id: Text.min(1),
      title: Text.min(1),
      description: Text,
      province: z.literal('ILOILO'),
      municipality: Text.min(1),
      year: z.literal('2026'),
      status: Text.min(1),
      remarks: Text,
      allotment: Pesos,
      contractCost: Pesos,
      obligation: Pesos,
      disbursement: Pesos,
      accomplishment: z.number().min(0).max(100).nullable(),
    }),
  ),
});
export type Row = z.infer<typeof Page>['rows'][number];

const Centavos = z.int().nonnegative();
// What the layer holds for one project.
export const Project = Page.shape.rows.element.omit({ province: true }).extend({
  areaId: Text.min(1),
  allotment: Centavos,
  contractCost: Centavos,
  obligation: Centavos,
  disbursement: Centavos,
  snapshotId: Text.min(1),
});
export type Project = z.infer<typeof Project>;

const centavos = (pesos: number): number => {
  const value = Math.round(pesos * 100);
  if (!Number.isSafeInteger(value)) throw new Error(`${pesos} pesos is not a safe integer of centavos`);
  return value;
};

const fold = (name: string): string => name.toLocaleLowerCase('en').replace(/\s+/g, ' ');

export const irrigation: Adapter<Row> = {
  id: 'irrigation',
  title: 'Irrigation projects of the National Irrigation Administration, 2026',
  source: {
    id: 'nia-flow',
    organization: 'National Irrigation Administration',
    landingUrl: 'https://flow.nia.gov.ph/',
    termsUrl: null,
    access: 'api',
    status: 'verified',
    cadence: null,
  },
  rights: { status: 'permitted', licence: LICENCE, attribution: CREDIT, note: null },
  areasFrom: 'boundaries',
  period: '2026',
  coverage: 'National Irrigation Administration projects in Iloilo Province, fiscal year 2026',
  gaps: [
    'Fiscal year 2026 only',
    'Irrigation only: provincial accounts, crops or fisheries data are not available',
    'Do not add these to the budget lines: they are the same money',
    'A project is placed on the municipality the source names, even if its works reach others',
    'Accomplishment is the figure the source labels so; its separate physical and financial figures are not included',
    'The API is not documented and may change',
  ],
  maxDrift: 0,

  discover: () => [
    {
      url: URL_,
      served: 'application/json',
      mime: 'application/json',
      sha256: null,
      upstreamRevision: null,
      published: null,
      maxBytes: 1_000_000,
    },
  ],

  parse: (raws) =>
    raws.flatMap((raw) => {
      const { rows, total } = Page.parse(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw.body)));
      if (rows.length !== total) throw new Error(`${rows.length} rows, total ${total}`);
      return rows;
    }),

  normalize(rows, snapshots, registry = []) {
    const units = registry.filter((a) => a.type === 'municipality' || a.type === 'component_city');
    const features = rows
      .toSorted((a, b) => (a.id < b.id ? -1 : 1))
      .map(({ province: _province, ...row }) => {
        const [area, ...more] = units.filter((a) => fold(a.name) === fold(row.municipality));
        if (!area || more.length > 0) throw new Error(`no single area for municipality "${row.municipality}"`);
        const properties = Project.parse({
          ...row,
          areaId: area.id,
          municipality: area.name,
          allotment: centavos(row.allotment),
          contractCost: centavos(row.contractCost),
          obligation: centavos(row.obligation),
          disbursement: centavos(row.disbursement),
          snapshotId: snapshots[0].id,
        });
        return { type: 'Feature', properties, geometry: null };
      });
    if (new Set(rows.map((r) => r.id)).size !== rows.length) throw new Error('duplicate project id');
    const text = JSON.stringify({ type: 'FeatureCollection', attribution: CREDIT, licence: LICENCE, features });
    return {
      areas: [],
      observations: [],
      evidence: [],
      layers: [{ name: 'irrigation-projects', features: features.length, text }],
    };
  },
};
