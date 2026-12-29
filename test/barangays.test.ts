import assert from 'node:assert/strict';
import test from 'node:test';
import { matchBarangays } from '../lib/barangays.ts';
import type { Bucket } from '../lib/barangays.ts';
import { placeIds } from '../lib/infrastructure.ts';
import type { Area, BudgetLine } from '../lib/schemas.ts';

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
  Maasin: ['Tubang'],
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
