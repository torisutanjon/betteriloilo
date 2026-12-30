import assert from 'node:assert/strict';
import test from 'node:test';
import { matchBarangays, normalise, townMoney, YEARS } from '../lib/barangays.ts';
import type { Bucket, TownMoney } from '../lib/barangays.ts';
import { readBudget } from '../lib/budget.ts';
import { placeIds } from '../lib/infrastructure.ts';
import { readPlaces } from '../lib/places.ts';
import type { Area, BudgetLine } from '../lib/schemas.ts';
import { dataDir, readLive } from '../pipeline/store.ts';

let n = 0;
const area = (name: string, type: Area['type'], parentId: string | null, id = `a${++n}`): Area => ({
  id,
  name,
  type,
  parentId,
  psgc: { code: String(++n).padStart(10, '0'), version: '2026-Q1', validFrom: null, validTo: null },
});

const barangays: Record<string, string[]> = {
  'Santa Barbara': [
    'Cadagmayan Norte', 'Cadagmayan Sur', 'Cafe', 'Duyanduyan', 'Barangay Zone I', 'Barangay Zone II',
    'Balabag', 'Jibao-an', 'Pungsod', 'Buayahon', 'Bitaog-Taytay',
  ],
  Alimodian: ['Cabunsaan'],
  Banate: ['Poblacion'],
  Miagao: ['Dingle', 'Durog', 'Baraclayan'],
  Cabatuan: ['Tigbauan Road', 'Zone I Pob.', 'Zone X Pob.', 'Zone XI Pob.'],
  Carles: ['Bancal', 'Tinigban'],
  'San Miguel': ['Bgy. 1 Pob.', 'Bgy. 10', 'Bgy. 11 Pob.'],
  Maasin: ['Tubang', 'Santa Rita'],
  Guimbal: ['Igcocolo'],
  Jordan: ['Manganese', 'Jamog'],
  Ajuy: ['Barrido'],
  Leganes: ['Poblacion'],
  Dingle: [],
  Anilao: ['Poblacion', 'Balabag', 'Sambag Culob'],
  'Barotac Viejo': ['Poblacion'],
  Tigbauan: [],
  Zarraga: [],
};

const towns = new Map<string, Area>();
const areas: Area[] = [];
for (const [name, list] of Object.entries(barangays)) {
  const town = area(name, 'municipality', 'iloilo-province');
  towns.set(name, town);
  areas.push(town, ...list.map((b) => area(b, 'barangay', town.id)));
}
const city = area('City of Iloilo', 'highly_urbanized_city', null, 'iloilo-city');
towns.set(city.name, city);
areas.push(
  city,
  ...['San Isidro (Jaro)', 'San Isidro (La Paz)', 'So-oc'].map((b) => area(b, 'barangay', city.id)),
);

// [town, title, bucket, matched names]; a title without an ending gets ", <town>, Iloilo".
type Row = [string, string, Bucket, ...string[]];
const check = (rows: Row[]): void => {
  for (const [name, given, bucket, ...names] of rows) {
    const town = towns.get(name)!;
    const title = /Iloilo( City)?$|Iloilo - |Barangay Nabitasan$/.test(given) ? given : `${given}, ${name}, Iloilo`;
    const match = matchBarangays(title, town, areas);
    const matched = match.codes.map((code) => areas.find((a) => a.psgc.code === code)!.name);
    assert.deepEqual([match.bucket, matched.sort()], [bucket, names.sort()], title);
  }
};

test('a marked name is one barangay', () =>
  check([
    ['Santa Barbara', 'Building, Barangay Cadagmayan Norte', 'one', 'Cadagmayan Norte'],
    ['Santa Barbara', 'Building, Barangay Café', 'one', 'Cafe'],
    ['Alimodian', 'Access Road to Brgy.Cabunsaan Road Section', 'one', 'Cabunsaan'],
    ['Banate', 'Building, Brgy, Poblacion', 'one', 'Poblacion'],
    ['Miagao', 'Road, Barangay Dingle', 'one', 'Dingle'],
    ['Cabatuan', 'Building, Barangay Tigbauan Road', 'one', 'Tigbauan Road'],
  ]));

test('a whole comma part is one barangay', () =>
  check([
    ['Santa Barbara', 'Building, Duyan - Duyan', 'one', 'Duyanduyan'],
    ['Carles', 'Building, Barangay Sitio Camendes, Bancal', 'one', 'Bancal'],
  ]));

test('numerals and Pob. are the same name', () =>
  check([
    ['Santa Barbara', 'Building, Barangay Zone 2', 'one', 'Barangay Zone II'],
    ['Cabatuan', 'Building, Brgy. Zone XI', 'one', 'Zone XI Pob.'],
    ['San Miguel', 'Building, Brgy. 1', 'one', 'Bgy. 1 Pob.'],
  ]));

test('two names are several', () =>
  check([
    ['Santa Barbara', 'Flood Control, Brgy. Balabag and Jibao - an', 'several', 'Balabag', 'Jibao-an'],
    ['Santa Barbara', 'Road, Barangay Pungsod to Buayahon', 'several', 'Pungsod', 'Buayahon'],
    ['Santa Barbara', 'Road, Brgy. Café to Brgy. Bitaog-Taytay', 'several', 'Cafe', 'Bitaog-Taytay'],
    ['Miagao', 'Road, Barangay Durog - Barangay Baraklayan', 'several', 'Durog'],
    ['Maasin', 'Concreting of Brgy. Tubang FMR, Brgy. Tubang', 'one', 'Tubang'],
  ]));

test('other text is not a barangay', () =>
  check([
    ['Carles', 'Building, Tinigban Integrated School', 'town'],
    ['Santa Barbara', 'Circumferential Road, Santa Barbara, Iloilo - Sta. 2+942', 'town'],
    ['Santa Barbara', 'Building, Brgy. Poblacion', 'town'],
    ['Ajuy', 'Concreting of Brgy. Bairan FMR, Brgy. Bairan', 'town'],
    ['Leganes', 'Road leading to Roro Port, Zarraga - Sitio Kaingin, Barangay Nabitasan', 'town'],
  ]));

test('the City needs a district for a repeated name', () =>
  check([
    ['City of Iloilo', 'Wall, Brgy. San Isidro, Jaro, Iloilo City', 'one', 'San Isidro (Jaro)'],
    ['City of Iloilo', 'Wall, Brgy. San Isidro, Lapaz, Iloilo City', 'one', 'San Isidro (La Paz)'],
    ['City of Iloilo', 'Wall, Brgy. San Isidro, Iloilo City', 'town'],
    ['City of Iloilo', 'Office, Brgy. Sooc, Mandurriao, Iloilo City', 'one', 'So-oc'],
  ]));

test('another town, an unread name or joined numbers never give one barangay', () =>
  check([
    ['Santa Barbara', 'Road, Barangay Balabag, Santa Barbara, Iloilo - Zarraga, Iloilo', 'town'],
    ['Santa Barbara', 'Road, Brgy. Balabag (Phase 1) and Nowhere', 'several', 'Balabag'],
    ['Miagao', 'Road, Miagao, Iloilo; Dingle, Iloilo', 'town'],
    ['San Miguel', 'Road, Brgy. 1-1', 'one', 'Bgy. 1 Pob.'],
  ]));

test('a word after a hyphen that is no barangay keeps the line from being one', () =>
  check([
    ['Guimbal', 'Flood Control, Brgy. Igcocolo-Sipitan Section', 'several', 'Igcocolo'],
    ['Jordan', 'Construction of Road, Brgy. Manganese-Gupis Road', 'several', 'Manganese'],
  ]));

test('a station, a school or a town after a hyphen leaves one barangay', () =>
  check([
    ['Jordan', 'Road, Barangay Jamog - Station 0+000 - Station 0+270', 'one', 'Jamog'],
    ['Jordan', 'Road, Barangay Jamog - Sta. 0+000', 'one', 'Jamog'],
    ['Jordan', 'Concreting of Brgy. Jamog - Elementary School FMR, Brgy. Jamog', 'one', 'Jamog'],
    ['Jordan', 'Road, Barangay Jamog - Jordan, Iloilo', 'one', 'Jamog'],
  ]));

test('Sta without a dot is Santa, but not before a station number', () => {
  check([
    ['Maasin', 'Building, Barangay Sta Rita', 'one', 'Santa Rita'],
    ['Maasin', 'Road, Barangay Tubang, Maasin, Iloilo - Sta 0+000 - Sta 0+750', 'one', 'Tubang'],
  ]);
  for (const text of ['Sta. 1+000', 'Sta 1+000', 'Sta - 5+504']) assert.ok(!normalise(text).includes('santa'), text);
});

test('a qualifier after a name makes it an unlisted place', () =>
  check([
    ['Santa Barbara', 'Road, Barangay Balabag Norte, Santa Barbara, Iloilo', 'town'],
    ['Barotac Viejo', 'Road, Barangay Poblacion Ilawod', 'town'],
    ['Barotac Viejo', 'Road, Barangay Poblacion Road', 'one', 'Poblacion'],
  ]));

test('Poblacion before part of another barangay name is not Poblacion', () => {
  const town = towns.get('Anilao')!;
  const match = matchBarangays('Road, Barangay Poblacion Culob-Balabag, Anilao, Iloilo', town, areas);
  const poblacion = areas.find((a) => a.parentId === town.id && a.name === 'Poblacion')!;
  assert.notEqual(match.bucket, 'one');
  assert.ok(!match.codes.includes(poblacion.psgc.code));
});

test('a town named with its province is not a barangay of the same name', () =>
  check([
    ['Miagao', 'Road, Barangay Durog, Miagao, Iloilo; Dingle, Iloilo', 'town'],
    ['Miagao', 'Road, Barangay Durog, Dingle, Iloilo', 'town'],
  ]));

test('a City line is placed in the City whatever its title says', () => {
  const line = { areaId: 'iloilo-city', title: 'Road, Zarraga, Iloilo' } as BudgetLine;
  assert.deepEqual(placeIds(line, areas), ['iloilo-city']);
});

const line = (
  title: string,
  centavos: number,
  { year = '2025', stage = 'gaa' }: { year?: string; stage?: 'gaa' | 'nep' } = {},
): BudgetLine => ({
  id: `l${++n}`,
  year,
  title,
  agency: 'DPWH',
  program: null,
  office: null,
  expenseClass: null,
  areaId: 'iloilo-province',
  mergedLines: 1,
  snapshotId: 's1',
  url: `https://example.test/l${n}`,
  originalId: `o${n}`,
  amounts: [{ stage, measure: { state: 'reported', unit: 'centavos', value: centavos }, url: null }],
});

const santaBarbaraTown = towns.get('Santa Barbara')!;
const oneLine = 'Building, Barangay Balabag, Santa Barbara, Iloilo';
const severalLine = 'Road, Barangay Pungsod to Buayahon, Santa Barbara, Iloilo';
const townLine = 'Building, Santa Barbara, Iloilo';

test('each line is in one bucket and the buckets add up to the total', () => {
  const money = townMoney(
    [line(oneLine, 100), line(severalLine, 200), line(townLine, 400)],
    santaBarbaraTown,
    areas,
  );
  assert.deepEqual(money.buckets, {
    one: { centavos: 100, lines: 1 },
    several: { centavos: 200, lines: 1 },
    town: { centavos: 400, lines: 1 },
  });
  assert.deepEqual(money.total, { centavos: 700, lines: 3 });
  assert.equal(new Set(money.lines.map((l) => l.id)).size, 3);
});

test('only enacted lines of 2022 to 2026 are added', () => {
  assert.deepEqual(YEARS, ['2022', '2023', '2024', '2025', '2026']);
  const kept = [line(oneLine, 100, { year: '2022' })];
  const ignored = [
    line(oneLine, 1, { year: '2021' }),
    line(oneLine, 2, { year: '2027', stage: 'nep' }),
    line('Building, Barangay Durog, Miagao, Iloilo', 4),
  ];
  assert.deepEqual(
    townMoney([...kept, ...ignored], santaBarbaraTown, areas),
    townMoney(kept, santaBarbaraTown, areas),
  );
});

test('a shared line gives a barangay no money', () => {
  const money = townMoney([line(severalLine, 200)], santaBarbaraTown, areas);
  assert.deepEqual(
    money.barangays.map(({ name, centavos, lines, shared }) => ({ name, centavos, lines, shared })),
    [
      { name: 'Buayahon', centavos: 0, lines: 0, shared: 1 },
      { name: 'Pungsod', centavos: 0, lines: 0, shared: 1 },
    ],
  );
  assert.equal(money.unnamed, barangays['Santa Barbara'].length - 2);
});

const inBarangay = (name: string): string => `Building, Barangay ${name}, Santa Barbara, Iloilo`;

test('a one-barangay line credits its barangay', () => {
  const money = townMoney(
    [
      line(inBarangay('Cafe'), 100),
      line(inBarangay('Balabag'), 200),
      line(inBarangay('Pungsod'), 500),
      line(inBarangay('Balabag'), 300),
      line(inBarangay('Buayahon'), 100),
    ],
    santaBarbaraTown,
    areas,
  );
  assert.deepEqual(
    money.barangays.map(({ name, centavos, lines, shared }) => ({ name, centavos, lines, shared })),
    [
      { name: 'Balabag', centavos: 500, lines: 2, shared: 0 },
      { name: 'Pungsod', centavos: 500, lines: 1, shared: 0 },
      { name: 'Buayahon', centavos: 100, lines: 1, shared: 0 },
      { name: 'Cafe', centavos: 100, lines: 1, shared: 0 },
    ],
  );
  assert.equal(money.unnamed, barangays['Santa Barbara'].length - 4);
});

test('lines are newest then largest, with their merged count and source', () => {
  const merged = line(oneLine, 100, { year: '2025' });
  merged.mergedLines = 3;
  merged.amounts[0].url = 'https://example.test/amount';
  const old = line(oneLine, 900, { year: '2023' });
  const large = line(oneLine, 500, { year: '2025' });
  const money = townMoney([old, merged, large], santaBarbaraTown, areas);
  assert.deepEqual(
    money.lines.map(({ id, mergedLines, url }) => ({ id, mergedLines, url })),
    [
      { id: large.id, mergedLines: 1, url: large.url },
      { id: merged.id, mergedLines: 3, url: 'https://example.test/amount' },
      { id: old.id, mergedLines: 1, url: old.url },
    ],
  );
});

test('a line naming two towns is listed in both and added to neither', () => {
  const DIVERSION =
    'Dumangas-Barotac Nuevo Diversion Road, Barangay Agcuyawan Calsada - Barangay Agcuyawan Pulo, Barotac Nuevo, Iloilo - Barangay Bolilao, Dumangas, Iloilo - Sta. 0 + 000 - Sta. 1 + 140';
  const pair = ['Dumangas', 'Barotac Nuevo'].map((name) =>
    area(name, 'municipality', 'iloilo-province', name.toLowerCase().replace(' ', '-')),
  );
  for (const town of pair) {
    const money = townMoney([line(DIVERSION, 100)], town, [...areas, ...pair]);
    assert.equal(money.twoTowns.length, 1);
    assert.deepEqual(money.total, { centavos: 0, lines: 0 });
    assert.deepEqual(money.lines, []);
    assert.deepEqual(money.barangays, []);
    const empty = { centavos: 0, lines: 0 };
    assert.deepEqual(money.buckets, { one: empty, several: empty, town: empty });
  }
});

test('a barangay a two-town line names is not counted as unnamed, and gets no money', () => {
  const town = area('Dumangas', 'municipality', 'iloilo-province', 'dumangas');
  const other = area('Barotac Nuevo', 'municipality', 'iloilo-province', 'barotac-nuevo');
  const own = ['Bolilao', 'Paloc'].map((name) => area(name, 'barangay', town.id));
  const title = 'Road, Barangay Bolilao and Barangay Paloc, Dumangas, Iloilo - Barotac Nuevo, Iloilo';
  const money = townMoney([line(title, 100)], town, [...areas, town, other, ...own, area('Tabucan', 'barangay', town.id)]);
  assert.equal(money.twoTowns.length, 1);
  assert.equal(money.unnamed, 1);
  assert.deepEqual(money.barangays, []);
  assert.deepEqual(money.total, { centavos: 0, lines: 0 });
});

test('an enacted amount that is not reported is an error', () => {
  const missing = line(oneLine, 100);
  missing.amounts[0].measure = { state: 'unavailable', unit: 'centavos' };
  assert.throws(() => townMoney([missing], santaBarbaraTown, areas), /not reported/);
});

test('the live release adds up', { skip: readLive(dataDir)?.version !== '2026-12-29.4' }, () => {
  const { lines } = readBudget(dataDir)!;
  const places = readPlaces(dataDir)!;
  const units = places.areas.filter((a) =>
    ['municipality', 'component_city', 'highly_urbanized_city'].includes(a.type),
  );
  assert.equal(units.length, 44);
  const money = new Map(units.map((u) => [u.name, townMoney(lines, u, places.areas)]));
  const sumOf = (pick: (m: TownMoney) => number): number => [...money.values()].reduce((t, m) => t + pick(m), 0);

  // Santa Barbara: 50 titles were read by hand, the 51st by an AI agent.
  const santaBarbara = money.get('Santa Barbara')!;
  assert.deepEqual(santaBarbara.buckets, {
    one: { centavos: 26_700_000_000, lines: 38 },
    several: { centavos: 25_458_700_000, lines: 5 },
    town: { centavos: 17_780_000_000, lines: 8 },
  });
  assert.deepEqual(santaBarbara.total, { centavos: 69_938_700_000, lines: 51 });
  // All 44 units (43 in the province, and the City).
  assert.equal(sumOf((m) => m.total.lines), 2239);
  assert.equal(sumOf((m) => m.twoTowns.length), 2); // one line, seen from two towns
  const ones = sumOf((m) => m.buckets.one.lines);
  console.log(
    'live',
    JSON.stringify({
      total: sumOf((m) => m.total.centavos),
      lines: sumOf((m) => m.total.lines),
      ones,
      several: sumOf((m) => m.buckets.several.lines),
      town: sumOf((m) => m.buckets.town.lines),
      twoTowns: sumOf((m) => m.twoTowns.length),
    }),
  );
  assert.ok(ones >= 1150 && ones <= 1230, String(ones)); // the prototype gave 1,192
});
