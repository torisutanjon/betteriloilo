import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { Bundle, BudgetLine } from '../lib/schemas.ts';
import { budgetGaa, budgetProposed, place } from '../pipeline/adapters/budget.ts';
import type { Net } from '../pipeline/fetch.ts';
import { ingest } from '../pipeline/run.ts';
import type { Report } from '../pipeline/run.ts';
import { allow } from '../pipeline/sources.ts';
import { readCurrent } from '../pipeline/store.ts';
import type { Adapter, Raw } from '../pipeline/types.ts';

// Fixtures are real rows recorded from budget.bettergov.ph, trimmed (see docs/data-sources/budget.md).
const read = (name: string): string => readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8');
const gaaText = read('budget-gaa.json');
const bicamText = read('budget-2027.json');
const { areas } = Bundle.parse(JSON.parse(read('population-2024.json')));

const raw = (text: string): Raw => ({ body: Buffer.from(text), url: 'https://budget.bettergov.ph/api/v1/x' }) as Raw;
const snapshots = [{ id: 'snap', url: 'https://budget.bettergov.ph/api/v1/x' }] as never;
const linesOf = (adapter: Adapter, text: string): BudgetLine[] =>
  adapter.normalize(adapter.parse([raw(text)]), snapshots).budgetLines ?? [];
const edit = (text: string, change: (json: any) => void): string => {
  const json = JSON.parse(text);
  change(json);
  return JSON.stringify(json);
};

test('place reads the area from the text', () => {
  const cases: [string, ReturnType<typeof place>][] = [
    ['Road, Brgy. Anabo, Lemery, Iloilo', 'iloilo-province'],
    ['Road, Lemery, Province of Iloilo', 'iloilo-province'],
    ['ROAD, BRGY. ANABO, LEMERY, ILOILO', 'iloilo-province'],
    ['UP Visayas, Iloilo City Campus', 'iloilo-city'],
    ['Building, City of Iloilo', 'iloilo-city'],
    ['Drainage, Molo, Iloilo City, Iloilo', 'iloilo-city'],
    ['DRAINAGE, ILOILO CITY, ILOILO', 'iloilo-city'],
    ['Road, Iloilo City - Sta. 1+000 - Sta. 2+000', 'iloilo-city'],
    ['Road, Iloilo City - K0001+000', 'iloilo-city'],
    ['Iloilo City-Leganes-Dumangas Coastal Rd', null],
    ['Iloilo City - Leganes Road', null],
    ['Iloilo-Antique Rd', null],
    ['Bridge along Road, Iloilo-Antique Rd', null],
    ['Iloilo-Antique Rd, Hamtic, Antique', 'outside'],
    ['Road, Sibalom, Antique', 'outside'],
    ['Flood control, Iloilo & Capiz', null],
    ['School, Jordan, Guimaras', 'outside'],
    ['Road, Passi, Iloilo and Dao, Capiz', null],
    ['Works, Oton, Iloilo and Molo, Iloilo City', null],
    ['Batad Super Health Center', null],
  ];
  for (const [text, expected] of cases) assert.equal(place(text), expected, text);
});

test('pesos become centavos, one GAA line per nonzero year', () => {
  const lines = linesOf(budgetGaa as Adapter, gaaText);
  const rows = JSON.parse(gaaText).data;
  const nonzero = rows.flatMap((r: any) => Object.values<any>(r.years).filter((y) => y.amount !== 0));
  assert.equal(lines.length, nonzero.length);
  const first = lines.find((l) => l.originalId === rows[0].fam_key)!;
  assert.deepEqual(first.amounts, [
    { stage: 'gaa', measure: { state: 'reported', unit: 'centavos', value: 4_000_000_000 }, url: null },
  ]);
  assert.match(first.id, /^gaa-2026-[a-f0-9]{16}$/);
  assert.equal(first.agency, 'State Universities and Colleges (SUCs)');
  assert.equal(first.areaId, 'iloilo-city');
  assert.throws(
    () => linesOf(budgetGaa as Adapter, edit(gaaText, (j) => (j.data[0].years['2026'].amount = 1e15))),
    /safe integer|matched/,
  );
});

test('a zero with a page is a zero, without a page it is not applicable', () => {
  const lines = linesOf(budgetProposed as Adapter, bicamText);
  const house = lines.find((l) => l.originalId === 'fmr:house_only:ib:p707:r16')!;
  const amount = Object.fromEntries(house.amounts.map((a) => [a.stage, a]));
  assert.deepEqual(amount.nep.measure, { state: 'not_applicable', unit: 'centavos' });
  assert.equal(amount.nep.url, null);
  assert.deepEqual(amount.senate.measure, { state: 'reported', unit: 'centavos', value: 0 });
  assert.match(amount.senate.url!, /#page=123$/);
  assert.deepEqual(amount.house.measure, { state: 'reported', unit: 'centavos', value: 1_500_000_000 });
  assert.equal(house.areaId, 'iloilo-province');
  const line = lines.find((l) => l.expenseClass === 'PS')!;
  assert.equal(line.title, 'Pototan, Iloilo Rehabilitation Center');
  assert.equal(line.areaId, 'iloilo-province');
});

test('GAA and proposal stages cannot mix, stages are unique and centavos', () => {
  const [line] = linesOf(budgetProposed as Adapter, bicamText);
  const [nep] = line.amounts;
  assert.equal(BudgetLine.safeParse(line).success, true);
  for (const amounts of [
    [nep, { ...nep, stage: 'gaa' }],
    [nep, nep],
    [{ ...nep, measure: { state: 'reported', unit: 'persons', value: 1 } }],
  ])
    assert.equal(BudgetLine.safeParse({ ...line, amounts }).success, false, JSON.stringify(amounts));
});

test('a short page set or wrong total is refused', () => {
  assert.throws(() => linesOf(budgetGaa as Adapter, edit(gaaText, (j) => j.data.pop())), /matched/);
  assert.throws(() => linesOf(budgetGaa as Adapter, edit(gaaText, (j) => j.meta.matched_amount++)), /matched/);
  for (const change of [
    (j: any) => (j.next_cursor = 'abc'),
    (j: any) => (j.meta.final = false),
    (j: any) => (j.meta.fiscal_year = 2026),
    (j: any) => (j.meta.scale = 'thousands'),
  ])
    assert.throws(() => linesOf(budgetProposed as Adapter, edit(bicamText, change)));
});

const temp = (t: TestContext): string => {
  const dir = mkdtempSync(join(tmpdir(), 'budget-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const URL_A = 'https://budget.bettergov.ph/api/v1/a';
// A registry of two areas, standing in for boundaries.
const registry: Adapter = {
  ...(budgetGaa as Adapter),
  id: 'boundaries',
  areasFrom: undefined,
  discover: () => [{ ...budgetGaa.discover()[0], url: 'https://budget.bettergov.ph/api/v1/areas', next: undefined }],
  parse: () => [],
  normalize: (_rows, [snapshot]) => ({
    areas,
    observations: [],
    evidence: areas.map((a) => ({
      recordId: a.id,
      field: 'name',
      snapshotId: snapshot.id,
      url: snapshot.url,
      locator: 'row',
      originalId: null,
      originalValue: null,
      verification: 'unverified' as const,
    })),
    layers: [{ name: 'shapes', features: 2, text: '{}' }],
  }),
};
const serve = (pages: Record<string, string>): Net => ({
  allow,
  sleep: async () => {},
  fetch: async (url) =>
    new Response(pages[String(url)] ?? '{}', { headers: { 'content-type': 'application/json' } }),
});
const one = (adapter: Adapter, url: string): Adapter => ({
  ...adapter,
  discover: () => [{ ...adapter.discover()[0], url }],
});
const run = (dir: string, adapter: Adapter, pages: Record<string, string>): Promise<Report> =>
  ingest({ dir, adapters: [registry, adapter], net: serve(pages) });

test('a changed meta.source is quarantined', async (t) => {
  const dir = temp(t);
  const other = edit(bicamText, (j) => (j.meta.source = 'House bill'));
  const [, result] = (await run(dir, one(budgetProposed as Adapter, URL_A), { [URL_A]: other })).results;
  assert.deepEqual([result.status, result.stage], ['quarantined', 'parse'], result.reasons.join());
});

test('follows next_cursor over two pages, and a changed line is quarantined', async (t) => {
  const dir = temp(t);
  const rows = JSON.parse(gaaText).data;
  const first = edit(gaaText, (j) => {
    j.data = rows.slice(0, 1);
    j.next_cursor = 'two';
  });
  const second = edit(gaaText, (j) => (j.data = rows.slice(1)));
  const url = budgetGaa.discover()[0].url;
  const adapter: Adapter = { ...(budgetGaa as Adapter), discover: () => budgetGaa.discover().slice(0, 1) };
  // The fixture is department 08; the first target is served whatever its department.
  const pages = { [url]: first, [`${url}&cursor=two`]: second };
  const [, result] = (await run(dir, adapter, pages)).results;
  assert.equal(result.status, 'published', result.reasons.join());
  assert.equal(result.snapshotIds.length, 2);
  assert.equal(result.records, linesOf(budgetGaa as Adapter, gaaText).length);
  assert.equal(readCurrent(dir)?.release.datasets[1].period, '2020/2026');

  const moved = edit(second, (j) => (j.data[0].years['2025'].amount += 1));
  const [, held] = (await run(dir, adapter, { ...pages, [`${url}&cursor=two`]: moved })).results;
  assert.equal(held.status, 'quarantined', held.reasons.join());
  assert.match(held.reasons.join(), /prior lines changed or missing/);
});

test('a budget document outside the pinned host is refused', () => {
  for (const url of ['https://evil.example/a.pdf', 'https://budget-assets.bettergov.ph.evil.example/a.pdf']) {
    const text = edit(bicamText, (j) => (j.data.rows[0].pdf_pages = { nep: url }));
    assert.throws(() => budgetProposed.parse([raw(text)]), /pdf_pages/, url);
  }
});

test('a changed agency, program or office is drift', async (t) => {
  for (const field of ['agency', 'office', 'headings']) {
    const dir = temp(t);
    const adapter = one(budgetProposed as Adapter, URL_A);
    const [, first] = (await run(dir, adapter, { [URL_A]: bicamText })).results;
    assert.equal(first.status, 'published', first.reasons.join());
    const moved = edit(bicamText, (j) => {
      const row = j.data.rows[0];
      if (field === 'headings') row.headings = ['Renamed', ...row.headings];
      else row[field] = 'Renamed';
    });
    const [, held] = (await run(dir, adapter, { [URL_A]: moved })).results;
    assert.equal(held.status, 'quarantined', `${field}: ${held.reasons.join()}`);
    assert.match(held.reasons.join(), /prior lines changed or missing/, field);
  }
});
