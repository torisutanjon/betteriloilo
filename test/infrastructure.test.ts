import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { agencyOf, enactedCounts, lineCounts, placesIn, readInfrastructure, toProjects } from '../lib/infrastructure.ts';
import type { Area, BudgetLine } from '../lib/schemas.ts';

const DPWH = 'Department of Public Works and Highways (DPWH)';
const DA = 'Department of Agriculture (DA)';
const NIA = 'National Irrigation Administration';

const area = (id: string, name: string, type: Area['type'] = 'municipality'): Area => ({
  id,
  name,
  type,
  parentId: 'iloilo-province',
  psgc: { code: '0000000000', version: '2026-Q1', validFrom: null, validTo: null },
});
const areas = [
  area('dumangas', 'Dumangas'),
  area('barotac-nuevo', 'Barotac Nuevo'),
  area('leganes', 'Leganes'),
  area('duenas', 'Dueñas'),
  area('santa-barbara', 'Santa Barbara'),
  area('miagao', 'Miagao'),
  area('passi', 'City of Passi', 'component_city'),
  area('iloilo-city', 'City of Iloilo', 'highly_urbanized_city'),
];

type Given = Partial<BudgetLine> & { segment?: string; stage?: 'gaa' | 'nep' };
let n = 0;
const line = ({ segment = '18', stage = 'gaa', ...rest }: Given = {}): BudgetLine => ({
  id: `l${++n}`,
  year: '2026',
  title: 'Road',
  agency: 'OFFICE OF THE SECRETARY',
  program: null,
  office: null,
  expenseClass: null,
  areaId: null,
  mergedLines: 1,
  snapshotId: 'snap',
  url: `https://budget.bettergov.ph/api/v1/x/departments/${segment}?q=Iloilo`,
  originalId: `o${n}`,
  amounts: [{ stage, measure: { state: 'reported', unit: 'centavos', value: 100 }, url: null }],
  ...rest,
});

test('DPWH lines are kept, except FY2027 lines that carry an expense class', () => {
  assert.equal(agencyOf(line()), DPWH);
  const fy = { segment: 'department-of-public-works-and-highways', stage: 'nep' } as const;
  assert.equal(agencyOf(line(fy)), DPWH);
  assert.equal(agencyOf(line({ ...fy, expenseClass: 'PS' })), null);
});

test('DA lines are kept only for farm-to-market roads', () => {
  assert.equal(agencyOf(line({ segment: '05', title: 'FMR at Brgy. X' })), DA);
  assert.equal(agencyOf(line({ segment: 'department-of-agriculture', program: 'Farm-to-Market Road Program' })), DA);
  assert.equal(agencyOf(line({ segment: '05', title: 'Rice seeds' })), null);
});

test('corporation lines are kept only for irrigation, and named as the line names them', () => {
  assert.equal(agencyOf(line({ segment: '35', title: 'Irrigation system', agency: NIA })), NIA);
  const other = { segment: 'budgetary-support-to-government-corporations', agency: 'BSGC' };
  assert.equal(agencyOf(line({ ...other, program: 'Irrigation support' })), 'BSGC');
  assert.equal(agencyOf(line({ segment: '35', title: 'Housing', agency: 'National Housing Authority' })), null);
  assert.equal(agencyOf(line({ segment: '14', title: 'Irrigation road' })), null);
});

const DIVERSION =
  'Dumangas-Barotac Nuevo Diversion Road, Barangay Agcuyawan Calsada - Barangay Agcuyawan Pulo, Barotac Nuevo, Iloilo - Barangay Bolilao, Dumangas, Iloilo - Sta. 0 + 000 - Sta. 1 + 140';

test('places are the units the title names before ", Iloilo"', () => {
  assert.deepEqual(placesIn(DIVERSION, areas), ['dumangas', 'barotac-nuevo']);
  assert.deepEqual(placesIn('Iloilo City-Leganes-Dumangas Coastal Rd', areas), []);
  assert.deepEqual(placesIn('Road, Leganes, Iloilo City', areas), []);
  assert.deepEqual(placesIn('Road, Leganes, Iloilo-Capiz Rd', areas), []);
  assert.deepEqual(placesIn('Road, Due±as, Iloilo', areas), ['duenas']);
  assert.deepEqual(placesIn('Road, Sta. Barbara, Iloilo', areas), ['santa-barbara']);
  assert.deepEqual(placesIn('Building, Barangay Zone V, Sta Barbara, Iloilo', areas), ['santa-barbara']);
  assert.deepEqual(placesIn('Road, Miag-ao, Province of Iloilo', areas), ['miagao']);
  assert.deepEqual(placesIn('Road, Passi City, Iloilo; Bridge, Passi, Iloilo', areas), ['passi']);
});

test('a road naming two municipalities is one project with one cost', () => {
  const [project, ...more] = toProjects([line({ title: DIVERSION, areaId: 'iloilo-province' })], areas);
  assert.equal(more.length, 0);
  assert.deepEqual(project.placeIds, ['dumangas', 'barotac-nuevo']);
  assert.equal(project.lines.length, 1);
  assert.equal(project.lines[0].amounts.length, 1);
});

test('years of one record are one project; enacted and proposed never merge', () => {
  const old = line({ originalId: 'same', year: '2024' });
  const recent = line({ originalId: 'same', year: '2025' });
  const proposed = line({ originalId: 'same', year: '2027', stage: 'nep' });
  const projects = toProjects([old, recent, proposed, line({ segment: '14' })], areas);
  assert.deepEqual(
    projects.map((p) => [p.id, p.lines.map((l) => l.year)]),
    [
      [recent.id, ['2025', '2024']],
      [proposed.id, ['2027']],
    ],
  );
});

test('unplaced records are kept, and City records are placed in the City', () => {
  const [unplaced, city] = toProjects([line(), line({ areaId: 'iloilo-city', title: DIVERSION })], areas);
  assert.deepEqual(unplaced.placeIds, []);
  assert.deepEqual(city.placeIds, ['iloilo-city']);
});

test('nothing is read without a release', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'bilo-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.equal(readInfrastructure(dir), null);
});

test('enacted records are counted once for each place they name', () => {
  const code = (a: Area, psgc: string): Area => ({ ...a, psgc: { ...a.psgc, code: psgc } });
  const given = [code(areas[0], '1'), code(areas[1], '2'), code(areas[2], '3')];
  const projects = toProjects(
    [line({ title: DIVERSION }), line(), line({ title: DIVERSION, year: '2027', stage: 'nep' }), line({ stage: 'nep' })],
    given,
  );
  assert.deepEqual(enactedCounts(projects, given), { byPlace: { '1': 1, '2': 1, '3': 0 }, notPlaced: 1 });
});

test('lines are counted by year and stage, newest first, never merged', () => {
  const lines = [
    line({ areaId: 'iloilo-province' }),
    line({ areaId: 'iloilo-city' }),
    line(),
    line({ stage: 'nep', areaId: 'iloilo-city' }),
    line({ year: '2027', stage: 'nep', areaId: 'iloilo-province' }),
  ];
  assert.deepEqual(lineCounts(lines), [
    { year: '2027', enacted: false, province: 1, city: 0, none: 0 },
    { year: '2026', enacted: true, province: 1, city: 1, none: 1 },
    { year: '2026', enacted: false, province: 0, city: 1, none: 0 },
  ]);
});
