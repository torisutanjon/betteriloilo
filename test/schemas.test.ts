import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Area, Bundle, Evidence, Measure, Period, Release, Snapshot } from '../lib/schemas.ts';

// Objects written inline here are synthetic (made up for the tests); real data is read from files.
const rights = { status: 'permitted', licence: 'CC0', attribution: 'Synthetic', note: null };
const source = {
  id: 'src',
  organization: 'Synthetic',
  landingUrl: 'https://example.org',
  termsUrl: null,
  access: 'download',
  status: 'verified',
  cadence: null,
};
const snapshot = {
  id: 'snap',
  sourceId: 'src',
  url: 'https://example.org/a.csv',
  retrievedAt: '2026-01-02T03:04:05Z',
  published: null,
  sha256: 'a'.repeat(64),
  mime: 'text/csv',
  upstreamRevision: null,
  rights,
};
const psgc = { code: '0000000001', version: '2026-Q3', validFrom: null, validTo: null };
const area = { id: 'prov', name: 'Synthetic', type: 'province', parentId: null, psgc };
const town = { ...area, id: 'town', type: 'municipality', parentId: 'prov' };
const observation = {
  id: 'obs',
  areaId: 'prov',
  metric: 'population',
  period: '2024',
  measure: { state: 'reported', unit: 'persons', value: 1 },
  snapshotId: 'snap',
  method: 'census',
  flags: [],
};
const evidence = {
  recordId: 'prov',
  field: 'name',
  snapshotId: 'snap',
  url: 'https://example.org/a.csv',
  locator: 'row 1',
  originalId: null,
  originalValue: null,
  verification: 'unverified',
};
const bundle = {
  sources: [source],
  snapshots: [snapshot],
  areas: [area, town],
  observations: [observation],
  evidence: [evidence, { ...evidence, recordId: 'town' }, { ...evidence, recordId: 'obs' }],
};

const ok = (schema: { safeParse(v: unknown): { success: boolean } }, value: unknown): void =>
  assert.equal(schema.safeParse(value).success, true, JSON.stringify(value));
const bad = (schema: { safeParse(v: unknown): { success: boolean } }, value: unknown): void =>
  assert.equal(schema.safeParse(value).success, false, JSON.stringify(value));

test('Measure', () => {
  ok(Measure, { state: 'reported', unit: 'persons', value: 0 });
  for (const state of ['unavailable', 'not_applicable', 'suppressed']) ok(Measure, { state, unit: 'centavos' });
  for (const value of [100.5, 2 ** 53, '1', null]) bad(Measure, { state: 'reported', unit: 'centavos', value });
  bad(Measure, { state: 'reported', unit: 'persons', value: -1 });
  bad(Measure, { state: 'suppressed', unit: 'persons', value: 1 });
});

test('Area', () => {
  ok(Area, area);
  ok(Area, town);
  bad(Area, { ...area, psgc: { ...psgc, code: 1000000001 } });
  bad(Area, { ...area, psgc: { ...psgc, code: '000000001' } });
  bad(Area, { ...area, psgc: { ...psgc, version: '3Q 2026' } });
  bad(Area, { ...area, psgc: { ...psgc, validFrom: '2026-02-01', validTo: '2026-01-01' } });
  bad(Area, { ...area, type: 'highly_urbanized_city', parentId: 'prov' });
  bad(Area, { ...town, type: 'barangay', parentId: null });
});

test('Period', () => {
  for (const value of ['2024', '2026-Q3', '2024-07', '2024-07-01']) ok(Period, value);
  for (const value of ['2023-02-31', '2024-13']) bad(Period, value);
});

test('Snapshot', () => {
  ok(Snapshot, snapshot);
  bad(Snapshot, { ...snapshot, url: 'http://example.org/a.csv' });
  bad(Snapshot, { ...snapshot, sha256: 'a'.repeat(63) });
  bad(Snapshot, { ...snapshot, retrievedAt: '2026-01-02T03:04:05+08:00' });
  bad(Snapshot, { ...snapshot, rights: { ...rights, status: 'unverified' } });
});

test('Release', () => {
  const { rights: _rights, ...retrieved } = snapshot;
  const dataset = {
    id: 'set',
    title: 'Synthetic',
    schemaVersion: '1',
    sources: [source],
    snapshots: [retrieved],
    period: '2024',
    coverage: 'Synthetic',
    gaps: [],
    records: 1,
    rights: { ...rights, status: 'unverified', note: 'Synthetic' },
    validation: 'passed',
    files: [] as object[],
  };
  const release = { version: '2026-01-02.1', publishedAt: '2026-01-02T03:04:05Z', previousVersion: null, datasets: [dataset] };
  ok(Release, release);
  const files = [{ path: 'a.json', mime: 'application/json', bytes: 1, sha256: 'a'.repeat(64) }];
  bad(Release, { ...release, datasets: [{ ...dataset, files }] });
  ok(Release, { ...release, datasets: [{ ...dataset, rights, files }] });
  for (const over of [
    { sources: undefined },
    { sources: [] },
    { snapshots: undefined },
    { snapshots: [] },
    { snapshots: [snapshot] },
    { snapshotIds: ['snap'] },
  ])
    bad(Release, { ...release, datasets: [{ ...dataset, ...over }] });
});

test('Bundle', () => {
  ok(Bundle, bundle);
  const fails = (change: Partial<Record<keyof typeof bundle, object[]>>, path: string, message: RegExp): void => {
    const issues = Bundle.safeParse({ ...bundle, ...change }).error?.issues ?? [];
    const found = issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    assert.equal(issues.length, 1, found.join('\n'));
    assert.equal(issues[0].path.join('.'), path);
    assert.match(issues[0].message, message);
  };
  fails({ sources: [source, source] }, 'sources.1.id', /duplicate id "src"/);
  fails({ snapshots: [snapshot, snapshot] }, 'snapshots.1.id', /duplicate id "snap"/);
  fails({ observations: [observation, { ...observation, id: 'prov' }] }, 'observations.1.id', /duplicate id "prov"/);
  fails({ snapshots: [{ ...snapshot, sourceId: 'nope' }] }, 'snapshots.0.sourceId', /unknown sourceId "nope"/);
  fails({ evidence: [...bundle.evidence, { ...evidence, snapshotId: 'nope' }] }, 'evidence.3.snapshotId', /unknown snapshotId "nope"/);
  fails({ observations: [{ ...observation, areaId: 'nope' }] }, 'observations.0.areaId', /"obs": unknown areaId "nope"/);
  fails({ areas: [area, { ...town, parentId: 'nope' }] }, 'areas.1.parentId', /"town": unknown parentId "nope"/);
  fails({ evidence: [...bundle.evidence, { ...evidence, recordId: 'nope' }] }, 'evidence.3.recordId', /unknown recordId "nope"/);
  fails({ evidence: bundle.evidence.slice(0, 2) }, 'observations.0', /"obs" has no evidence/);
  fails(
    {
      snapshots: [snapshot, { ...snapshot, id: 'other' }],
      evidence: [...bundle.evidence.slice(0, 2), { ...evidence, recordId: 'obs', snapshotId: 'other' }],
    },
    'observations.0',
    /"obs" has no evidence citing its snapshot "snap"/,
  );

  const outside = {
    ...bundle,
    areasFrom: 'registry',
    areas: [],
    observations: [{ ...observation, areaId: 'elsewhere' }],
    evidence: [{ ...evidence, recordId: 'obs' }],
  };
  ok(Bundle, outside);
  const issues = Bundle.safeParse({ ...outside, areas: [area], evidence: [evidence, ...outside.evidence] }).error?.issues;
  assert.deepEqual(
    issues?.map((i) => [i.path.join('.'), i.message]),
    [['areas', 'areas belong to the areasFrom dataset']],
  );
});

const readJson = (path: string): unknown => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

test('real population records are a valid bundle', () => {
  const { areas, observations } = Bundle.parse(readJson('./fixtures/population-2024.json'));
  assert.deepEqual(
    areas.map((a) => [a.psgc.code, a.parentId]),
    [
      ['0603000000', null],
      ['0631000000', null],
    ],
  );
  assert.deepEqual(
    observations.map((o) => o.measure),
    [
      { state: 'reported', unit: 'persons', value: 2082616 },
      { state: 'reported', unit: 'persons', value: 473728 },
    ],
  );
});

test('a real budget record maps to measures and evidence', () => {
  type BudgetRecord = { id: string; nep_php: number | null; hgab2_php: number; pdf_url: { hgab2: string } };
  const records = readJson('../docs/data-sources/samples/budget-hgab2027-sample.json') as BudgetRecord[];
  const record = records.find((r) => r.id === 'house-reading:2143');
  assert.ok(record);
  assert.deepEqual(Measure.parse({ state: 'reported', unit: 'centavos', value: record.hgab2_php * 100 }), {
    state: 'reported',
    unit: 'centavos',
    value: 28860000000,
  });
  assert.equal(record.nep_php, null);
  ok(Measure, { state: 'unavailable', unit: 'centavos' });
  Evidence.parse({
    recordId: record.id,
    field: 'hgab2_php',
    snapshotId: 'budget-hgab2027-sample',
    url: record.pdf_url.hgab2,
    locator: 'page 222',
    originalId: record.id,
    originalValue: '288600000',
    verification: 'unverified',
  });
});
