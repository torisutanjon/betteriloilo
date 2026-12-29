import { z } from 'zod';

const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const Text = z.string().trim().min(1);
const Url = z.url({ protocol: /^https$/ });
const Sha256 = z.string().regex(/^[a-f0-9]{64}$/);
const Day = z.iso.date();
const DateTime = z.iso.datetime();
const Count = z.int().nonnegative();

export const Period = z.union([Day, z.string().regex(/^\d{4}(-(Q[1-4]|0[1-9]|1[0-2]))?$/)]);
export type Period = z.infer<typeof Period>;

// A release may cover a range of years.
export const Span = z.union([Period, z.string().regex(/^\d{4}\/\d{4}$/)]);
export type Span = z.infer<typeof Span>;

export const Unit = z.enum(['persons', 'centavos']);
export type Unit = z.infer<typeof Unit>;

export const Measure = z.discriminatedUnion('state', [
  z
    .strictObject({ state: z.literal('reported'), unit: Unit, value: z.int() })
    .refine((m) => m.unit !== 'persons' || m.value >= 0, { path: ['value'], message: 'persons cannot be negative' }),
  z.strictObject({ state: z.enum(['unavailable', 'not_applicable', 'suppressed']), unit: Unit }),
]);
export type Measure = z.infer<typeof Measure>;

export const Rights = z
  .strictObject({
    status: z.enum(['permitted', 'unverified', 'restricted']),
    licence: Text,
    attribution: Text,
    note: Text.nullable(),
  })
  .refine((r) => r.status === 'permitted' || r.note !== null, {
    path: ['note'],
    message: 'rights that are not permitted need a note',
  });
export type Rights = z.infer<typeof Rights>;

export const Area = z
  .strictObject({
    id: Id,
    name: Text,
    type: z.enum(['province', 'highly_urbanized_city', 'component_city', 'municipality', 'barangay']),
    parentId: Id.nullable(),
    psgc: z
      .strictObject({
        code: z.string().regex(/^\d{10}$/),
        version: z.string().regex(/^\d{4}-Q[1-4]$/),
        validFrom: Day.nullable(),
        validTo: Day.nullable(),
      })
      .refine((p) => p.validFrom === null || p.validTo === null || p.validFrom <= p.validTo, {
        path: ['validTo'],
        message: 'validTo is before validFrom',
      }),
  })
  .refine((a) => (a.type === 'province' || a.type === 'highly_urbanized_city') === (a.parentId === null), {
    path: ['parentId'],
    message: 'only a province or highly urbanized city has no parent',
  });
export type Area = z.infer<typeof Area>;

export const Source = z.strictObject({
  id: Id,
  organization: Text,
  landingUrl: Url,
  termsUrl: Url.nullable(),
  access: z.enum(['download', 'api', 'manual']),
  status: z.enum(['discovery', 'verified', 'blocked', 'request-only', 'deprecated', 'production-ready']),
  cadence: Text.nullable(),
});
export type Source = z.infer<typeof Source>;

export const Snapshot = z.strictObject({
  id: Id,
  sourceId: Id,
  url: Url,
  retrievedAt: z.union([Day, DateTime]),
  published: Period.nullable(),
  sha256: Sha256,
  mime: Text,
  upstreamRevision: Text.nullable(),
  rights: Rights,
});
export type Snapshot = z.infer<typeof Snapshot>;

export const Observation = z.strictObject({
  id: Id,
  areaId: Id,
  metric: Id,
  period: Period,
  measure: Measure,
  snapshotId: Id,
  method: Text,
  flags: z.array(Id),
});
export type Observation = z.infer<typeof Observation>;

export const Evidence = z.strictObject({
  // Text, not Id: upstream record ids such as "house-reading:2143" contain colons.
  recordId: Text,
  field: Text,
  snapshotId: Id,
  url: Url,
  locator: Text,
  originalId: Text.nullable(),
  originalValue: Text.nullable(),
  verification: z.enum(['unverified', 'verified']),
});
export type Evidence = z.infer<typeof Evidence>;

export const Stage = z.enum(['gaa', 'nep', 'house', 'senate', 'bicam']);
export type Stage = z.infer<typeof Stage>;

export const BudgetLine = z
  .strictObject({
    id: Id,
    year: z.string().regex(/^\d{4}$/),
    title: Text,
    agency: Text,
    program: Text.nullable(),
    office: Text.nullable(),
    expenseClass: Text.nullable(),
    // null: the record does not name one area.
    areaId: Id.nullable(),
    // GAA years[Y].count; 1 for FY2027.
    mergedLines: z.int().positive(),
    snapshotId: Id,
    url: Url,
    originalId: Text,
    amounts: z.array(z.strictObject({ stage: Stage, measure: Measure, url: Url.nullable() })).min(1),
  })
  .superRefine(({ amounts }, ctx) => {
    const stages = new Set(amounts.map((a) => a.stage));
    const fail = (message: string): void => {
      ctx.addIssue({ code: 'custom', path: ['amounts'], message });
    };
    if (stages.size !== amounts.length) fail('a stage appears twice');
    if (stages.has('gaa') && stages.size > 1) fail('gaa cannot sit beside another stage');
    if (amounts.some((a) => a.measure.unit !== 'centavos')) fail('budget amounts are in centavos');
  });
export type BudgetLine = z.infer<typeof BudgetLine>;

const Version = z.string().regex(/^\d{4}-\d{2}-\d{2}\.\d+$/);

export const Release = z.strictObject({
  version: Version,
  publishedAt: DateTime,
  previousVersion: Version.nullable(),
  datasets: z.array(
    z
      .strictObject({
        id: Id,
        title: Text,
        schemaVersion: Text,
        sources: z.array(Source).min(1),
        // Rights are stated once, on the dataset.
        snapshots: z.array(Snapshot.omit({ rights: true })).min(1),
        period: Span,
        coverage: Text,
        gaps: z.array(Text),
        records: Count,
        rights: Rights,
        validation: z.literal('passed'),
        files: z.array(z.strictObject({ path: Text, mime: Text, bytes: Count, sha256: Sha256 })),
      })
      .refine((d) => d.rights.status === 'permitted' || d.files.length === 0, {
        path: ['files'],
        message: 'files cannot be released unless rights are permitted',
      }),
  ),
});
export type Release = z.infer<typeof Release>;

export const Layer = z.strictObject({
  name: Id,
  mime: z.enum(['application/geo+json', 'application/vnd.mapbox-vector-tile']),
  features: z.int().positive(),
  bytes: Count,
  sha256: Sha256,
});
export type Layer = z.infer<typeof Layer>;

export const Bundle = z
  .strictObject({
    sources: z.array(Source),
    snapshots: z.array(Snapshot),
    areas: z.array(Area),
    observations: z.array(Observation),
    evidence: z.array(Evidence),
    layers: z.array(Layer).optional(),
    budgetLines: z.array(BudgetLine).optional(),
    areasFrom: Id.optional(),
  })
  .superRefine((bundle, ctx) => {
    const fail = (path: (string | number)[], message: string): void => {
      ctx.addIssue({ code: 'custom', path, message });
    };
    const unique = (ids: Set<string>, key: string, rows: { id: string }[]): Set<string> => {
      rows.forEach(({ id }, i) => {
        if (ids.has(id)) fail([key, i, 'id'], `duplicate id "${id}"`);
        ids.add(id);
      });
      return ids;
    };
    const sources = unique(new Set(), 'sources', bundle.sources);
    const snapshots = unique(new Set(), 'snapshots', bundle.snapshots);
    const areas = unique(new Set(), 'areas', bundle.areas);
    if (bundle.areasFrom !== undefined && bundle.areas.length > 0) fail(['areas'], 'areas belong to the areasFrom dataset');
    const records = unique(new Set(areas), 'observations', bundle.observations);
    unique(records, 'budgetLines', bundle.budgetLines ?? []);
    const names = new Set<string>();
    bundle.layers?.forEach(({ name }, i) => {
      if (names.has(name)) fail(['layers', i, 'name'], `duplicate layer "${name}"`);
      names.add(name);
    });
    const resolve = (ids: Set<string>, path: [string, number, string], value: string, record: string): void => {
      if (!ids.has(value)) fail(path, `"${record}": unknown ${path[2]} "${value}"`);
    };

    bundle.snapshots.forEach((s, i) => resolve(sources, ['snapshots', i, 'sourceId'], s.sourceId, s.id));
    bundle.areas.forEach((a, i) => {
      if (a.parentId !== null) resolve(areas, ['areas', i, 'parentId'], a.parentId, a.id);
      if (!bundle.evidence.some((e) => e.recordId === a.id)) fail(['areas', i], `"${a.id}" has no evidence`);
    });
    bundle.observations.forEach((o, i) => {
      // With areasFrom the ids are checked against that dataset at publish.
      if (bundle.areasFrom === undefined) resolve(areas, ['observations', i, 'areaId'], o.areaId, o.id);
      resolve(snapshots, ['observations', i, 'snapshotId'], o.snapshotId, o.id);
      const cited = bundle.evidence.filter((e) => e.recordId === o.id);
      if (cited.length === 0) fail(['observations', i], `"${o.id}" has no evidence`);
      else if (!cited.some((e) => e.snapshotId === o.snapshotId))
        fail(['observations', i], `"${o.id}" has no evidence citing its snapshot "${o.snapshotId}"`);
    });
    bundle.budgetLines?.forEach((l, i) => {
      if (l.areaId !== null && bundle.areasFrom === undefined) resolve(areas, ['budgetLines', i, 'areaId'], l.areaId, l.id);
      resolve(snapshots, ['budgetLines', i, 'snapshotId'], l.snapshotId, l.id);
    });
    bundle.evidence.forEach((e, i) => {
      resolve(records, ['evidence', i, 'recordId'], e.recordId, e.recordId);
      resolve(snapshots, ['evidence', i, 'snapshotId'], e.snapshotId, e.recordId);
    });
  });
export type Bundle = z.infer<typeof Bundle>;
