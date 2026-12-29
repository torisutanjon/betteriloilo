import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { irrigation } from '../pipeline/adapters/irrigation.ts';
import { checkUrl } from '../pipeline/fetch.ts';
import { allow } from '../pipeline/sources.ts';
import type { Area } from '../lib/schemas.ts';
import type { Raw } from '../pipeline/types.ts';

// Synthetic rows, shaped like flow.nia.gov.ph/api/projects.
const project = (id: string, municipality: string, extra: object = {}): object => ({
  id,
  title: `Synthetic system ${id}`,
  description: 'Synthetic works',
  province: 'ILOILO',
  municipality,
  year: '2026',
  status: 'Ongoing',
  remarks: 'contracted',
  allotment: 9000000,
  contractCost: 6059387.62,
  obligation: 6059388,
  disbursement: 0,
  accomplishment: 37.61,
  contractor: 'Synthetic Contractor',
  ...extra,
});

const area = (id: string, name: string, type: Area['type']): Area => ({
  id,
  name,
  type,
  parentId: 'iloilo-province',
  psgc: { code: '0990100000', version: '2026-Q3', validFrom: null, validTo: null },
});
const registry = [
  area('oton', 'Oton', 'municipality'),
  area('leon', 'Leon', 'municipality'),
  area('leon-barangay', 'Oton', 'barangay'),
];

const rows = (projects: object[], total = projects.length): ReturnType<typeof irrigation.parse> =>
  irrigation.parse([{ body: Buffer.from(JSON.stringify({ rows: projects, total })) } as Raw]);
const layerOf = (projects: object[]): { features: { properties: any; geometry: unknown }[] } => {
  const { layers } = irrigation.normalize(rows(projects), [{ id: 'snap' }] as never, registry);
  assert.equal(layers?.[0].name, 'irrigation-projects');
  return JSON.parse(String(layers[0].text));
};

test('the API path is allowed, and only it', () => {
  const [{ url }] = irrigation.discover();
  assert.equal(checkUrl(url, allow).intervalMs, 1000);
  assert.throws(() => checkUrl('https://flow.nia.gov.ph/api/users', allow));
});

test('a short page is refused', () => {
  assert.throws(() => rows([project('a', 'Oton')], 2), /1 rows, total 2/);
});

test('another province or year is refused', () => {
  assert.throws(() => rows([project('a', 'Oton', { province: 'CAPIZ' })]));
  assert.throws(() => rows([project('a', 'Oton', { year: '2025' })]));
});

test('projects are placed, sorted by id, in integer centavos, without other fields', () => {
  const { features } = layerOf([project('b', 'OTON'), project('a', 'Leon', { accomplishment: null, contractCost: 0 })]);
  assert.deepEqual(features.map((f) => f.properties.id), ['a', 'b']);
  assert.deepEqual(features.map((f) => f.geometry), [null, null]);
  const [a, b] = features.map((f) => f.properties);
  assert.equal(b.areaId, 'oton');
  assert.equal(b.municipality, 'Oton');
  assert.equal(b.contractCost, 605938762);
  assert.equal(b.allotment, 900000000);
  assert.equal(a.contractCost, 0);
  assert.equal(a.accomplishment, null);
  assert.ok(!('contractor' in b));
});

test('an unknown municipality or an unsafe amount is refused', () => {
  assert.throws(() => layerOf([project('a', 'Nowhere')]), /Nowhere/);
  assert.throws(() => layerOf([project('a', 'Oton', { allotment: 1e15 })]), /safe integer/);
});

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
test('the agriculture page lists projects, without totals, and tells unavailable from zero', () => {
  const html = readFileSync(new URL('../.fixture-out/agriculture/index.html', import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');
  const found = /<tbody>([\s\S]*)<\/tbody>/.exec(html)?.[1].split('</tr>').filter(Boolean) ?? [];
  assert.equal(found.length, 2);
  for (const text of ['Synthetic irrigation one', 'Synthetic Municipality', '₱90,000.00', '₱0.00', 'Unavailable'])
    assert.ok(found[0].includes(text), text);
  assert.ok(found[1].includes('0%'));
  assert.ok(!found[1].includes('Unavailable'));
  assert.doesNotMatch(html, /<tfoot/);
  for (const text of [/2026 only/, /irrigation only/i, /do not add/i, /provincial accounts, crops or fisheries/i, /Synthetic credit for irrigation/])
    assert.match(html, text);
  assert.match(page('index.html'), /<nav\b[\s\S]*href="\/agriculture\/"[\s\S]*<\/nav>/);
});

function page(path: string): string {
  return readFileSync(new URL(`../.fixture-out/${path}`, import.meta.url), 'utf8');
}

test('the agriculture page graphs reported accomplishment and counts the rest', () => {
  const html = readFileSync(new URL('../.fixture-out/agriculture/index.html', import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');
  const graph = /<figure class="bars">[\s\S]*?<\/figure>/.exec(html)?.[0] ?? '';
  assert.match(graph, /<figcaption>Accomplishment[^<]*percent/);
  assert.match(graph, /Synthetic irrigation two, Synthetic Municipality: 0%<span/);
  assert.ok(!graph.includes('Synthetic irrigation one'));
  assert.ok(html.includes('1 project reports no figure.'));
});
