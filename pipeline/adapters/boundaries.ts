import { z } from 'zod';
import type { Area, Bundle } from '../../lib/schemas.ts';
import { dissolve, problems } from '../geo.ts';
import type { Polygons } from '../geo.ts';
import type { Adapter } from '../types.ts';

const REVISION = 'c723de5be61a2445cb1494d4f8c00ec211a30601';
const BASE = `https://raw.githubusercontent.com/faeldon/philippines-json-maps/${REVISION}/`;

export const PINS: Record<string, string> = {
  'latest/geojson/provdists/medres/municities-provdist-603000000.0.01.json':
    'bd0c4041c9a0c826afc466aca2a715c44337487c8e1746a2cbbbc1b364dc5860',
  'latest/geojson/municities/medres/bgysubmuns-municity-603001000.0.01.json':
    '62bd0a8909fdd4e6d8a5419bfb31469647d10185ca6f1588d6bc085ad30f9f5e',
  'latest/geojson/municities/medres/bgysubmuns-municity-603002000.0.01.json':
    '552ca3a2c51eca711d3f75b8efac3b3b33ddf8f3dc2e0662043502fd563807ae',
  'latest/geojson/municities/medres/bgysubmuns-municity-603003000.0.01.json':
    '2cc4e28ad81491b4f288fea08a121209809463b34f20d1786c68a70957881e14',
  'latest/geojson/municities/medres/bgysubmuns-municity-603004000.0.01.json':
    '8f1a6fe0fa04023e05bbf293aae46589908e29325bc85de5b64f9ce1bde67e9d',
  'latest/geojson/municities/medres/bgysubmuns-municity-603005000.0.01.json':
    '896a5241328a3c1fcefccfe13a5ceaa637e572d3ad074df02a2dbb2262205010',
  'latest/geojson/municities/medres/bgysubmuns-municity-603006000.0.01.json':
    'a11eac1103a4fce66e43dfb7e0ddcde7e1908e4e2007cc4c335f990fd646c38a',
  'latest/geojson/municities/medres/bgysubmuns-municity-603007000.0.01.json':
    'fa29de2c75639917cf2732576e0c380d73f66309f3c525b2e4768ef324e1467f',
  'latest/geojson/municities/medres/bgysubmuns-municity-603008000.0.01.json':
    'a75fb3b9d372050b3580e417cf15ee0b0574f3150d6a087f853d57bfb57b9263',
  'latest/geojson/municities/medres/bgysubmuns-municity-603009000.0.01.json':
    'aa9bbb9df293bb7f97701e9e56e0191d60d6d96de236fe327d1565fac38f5533',
  'latest/geojson/municities/medres/bgysubmuns-municity-603010000.0.01.json':
    'cd44241df9e51b7e0718e9d9dca329b6cc7e5d783f867c0ff2dafdc1280caa21',
  'latest/geojson/municities/medres/bgysubmuns-municity-603012000.0.01.json':
    '8debdd468860f365df9dc89fa4005e467b462f4401028b08ee908671b8b04968',
  'latest/geojson/municities/medres/bgysubmuns-municity-603013000.0.01.json':
    '41247ce897d4e56cbf4bbb518c448fab9205c431d0c4bc18d0d5875a6ab6007f',
  'latest/geojson/municities/medres/bgysubmuns-municity-603014000.0.01.json':
    'fb6036f7f3b53d53d5e9df44014a549f532bf69272f284075e2828f2dfaf9c30',
  'latest/geojson/municities/medres/bgysubmuns-municity-603015000.0.01.json':
    '4db6ada7eff4abdd3e5c3ca5c5226bac673966a4b89dbb99eb549cb1124ec7af',
  'latest/geojson/municities/medres/bgysubmuns-municity-603016000.0.01.json':
    'c73b6e996f7428a4b22d7f70299d58448d3651c1369d80447f11f061c8e896de',
  'latest/geojson/municities/medres/bgysubmuns-municity-603017000.0.01.json':
    '8e391ccf77e37ca404d46b9c8d9886587a4f7c7d093d7c64b027c093312e46e5',
  'latest/geojson/municities/medres/bgysubmuns-municity-603018000.0.01.json':
    'e0bd38b0bacdfdaf9011ba017ca02ec54717d62560ee55198d98fcbbdb0e8237',
  'latest/geojson/municities/medres/bgysubmuns-municity-603019000.0.01.json':
    '088f75b76e633acae5b8972ed923fc31afdbec700bb8858c4cc4680d49f005d2',
  'latest/geojson/municities/medres/bgysubmuns-municity-603020000.0.01.json':
    'd6c801df3f4932f5e0b282efefc35ff2c52b3a16a4374d35a6685cc9abad134d',
  'latest/geojson/municities/medres/bgysubmuns-municity-603021000.0.01.json':
    '5f130452355b75aa16b903b5ad8b6b81d820e84bcc780d5ad760bdfb5ac39d22',
  'latest/geojson/municities/medres/bgysubmuns-municity-603023000.0.01.json':
    '846d137ffb4e8e26382b28eb5b3a01315f580a278816a7e616c393c08d2e93d2',
  'latest/geojson/municities/medres/bgysubmuns-municity-603025000.0.01.json':
    'c6140b7238b55749a2aedb29676adfa958e0da6feb62fcb1e3d044a4083b7751',
  'latest/geojson/municities/medres/bgysubmuns-municity-603026000.0.01.json':
    'def92f4b89381d630debfe2f87ccde2e098e9411d6b92672ab6f0a6543d65460',
  'latest/geojson/municities/medres/bgysubmuns-municity-603027000.0.01.json':
    '8658cdee1ab9bb6c020ee7c2ce20beeb4a4479bc933a2df09d24647e3faa2182',
  'latest/geojson/municities/medres/bgysubmuns-municity-603028000.0.01.json':
    'cc34106244817d6d722682892823bca0976862c93f8ca22f8cd4d1ab094201af',
  'latest/geojson/municities/medres/bgysubmuns-municity-603029000.0.01.json':
    '8e367690b0e78684de8724fdbac1155a2f6149fb2f6d6a5b8404b3de3a5c788a',
  'latest/geojson/municities/medres/bgysubmuns-municity-603030000.0.01.json':
    '62315fde42088d27b1aeeab1257c45d7c9e7d9242d90549123c94acb717f8401',
  'latest/geojson/municities/medres/bgysubmuns-municity-603031000.0.01.json':
    'cd29cbaf391032adc8267dc2235f65aa822aae3b76200e4874be6cc98995d9c0',
  'latest/geojson/municities/medres/bgysubmuns-municity-603032000.0.01.json':
    'e0ecfc052a8b350cceef8a1ab738afd7b2c8a27ed168fbeb6765d63b76e67a5c',
  'latest/geojson/municities/medres/bgysubmuns-municity-603034000.0.01.json':
    'db063942aa1e5919b70757588854aeb26f8b10b2ae940a32dc444c36a163f4c9',
  'latest/geojson/municities/medres/bgysubmuns-municity-603035000.0.01.json':
    '4329b50c4bff024963b70aecf543edc82f558efb1a7fbe98e43187f39e5e9ec0',
  'latest/geojson/municities/medres/bgysubmuns-municity-603036000.0.01.json':
    '72b8e09d26883f1e2308154e303dbfd6ef71c208b4f017e8148ceb8fcddf512a',
  'latest/geojson/municities/medres/bgysubmuns-municity-603037000.0.01.json':
    '6f3ebf3c6b0b7e4187fd0189663012bcdc6800ed159c5a3e6c87303678ee411b',
  'latest/geojson/municities/medres/bgysubmuns-municity-603038000.0.01.json':
    'bfcf05a1db430eb75294901c44c194b0c9bbf5a06d6599236e31ab7af7d1579b',
  'latest/geojson/municities/medres/bgysubmuns-municity-603039000.0.01.json':
    '2eb8ddadbd8beb6d293d50b35c6c8e8794639759aef53b7a25a42c8fef6874ad',
  'latest/geojson/municities/medres/bgysubmuns-municity-603040000.0.01.json':
    '590f4c666a686b6613fef1fa21d320dc9f2550dd5756db3979a7b1cad6522e91',
  'latest/geojson/municities/medres/bgysubmuns-municity-603041000.0.01.json':
    '7ea5fa0a676f987cc8d81439426452c99f1f3b6a2700d5dcb91cefebda276927',
  'latest/geojson/municities/medres/bgysubmuns-municity-603042000.0.01.json':
    '7fc9c9d1ee82fdfda2202d6077400b6d54d0024cef0d15ed1f79502e47122fd1',
  'latest/geojson/municities/medres/bgysubmuns-municity-603043000.0.01.json':
    'f6c0f1ccca0f8eb04d5f879a0b23709a2ac5df345fb02d63e1ddc623fcbfa2f6',
  'latest/geojson/municities/medres/bgysubmuns-municity-603044000.0.01.json':
    'a4a50d6aff9e2ff572b9379c5e1a2f6fe3af9566bf1e5aa3ff4e7e7329382866',
  'latest/geojson/municities/medres/bgysubmuns-municity-603045000.0.01.json':
    'c1ae60df62764fab47a096fec8e04bf16919f29192f1f8808548a9d897845283',
  'latest/geojson/municities/medres/bgysubmuns-municity-603046000.0.01.json':
    '3b06de96302860fed304158f3c68a8f64bfb278007e9087574909ed729e1fcac',
  'latest/geojson/municities/medres/bgysubmuns-municity-603047000.0.01.json':
    '364b63a75c8f39d083ae2700515ce9daebd38c51b5846caaea7dd54c4b7f2dc1',
  'latest/geojson/municities/medres/bgysubmuns-municity-631000000.0.01.json':
    'da10f8352ed59b74b201c3ca1607576fa945b723a5c5bb758ddd888ebe2cae66',
};

const PROVINCE = 603000000;
const CITY = 631000000;
const VERSION = '2026-Q3';

const LICENCE = 'CC BY 3.0 IGO (boundaries); MIT (matching and simplification)';
const CREDIT =
  'Philippines - Subnational Administrative Boundaries (COD-AB), NAMRIA and PSA via OCHA, CC BY 3.0 IGO; PSGC matching and simplification by James Faeldon (MIT). Modified.';
const DISCLAIMER =
  'Boundaries are simplified and approximate. They are not a legal or survey reference and imply no endorsement by NAMRIA, PSA or OCHA.';
const MIT_NOTICE = `MIT License

Copyright (c) James Faeldon.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

const Rings = z.array(z.array(z.tuple([z.number(), z.number()])));
const Name = z.string().trim().min(1);
const Code = z.int().positive();
const Collection = z.object({
  type: z.literal('FeatureCollection'),
  features: z.array(
    z.object({
      type: z.literal('Feature'),
      properties: z.object({
        adm3_psgc: Code,
        adm3_en: Name.optional(),
        adm4_psgc: Code.optional(),
        adm4_en: Name.optional(),
        geo_level: z.enum(['Mun', 'City', 'Bgy']),
      }),
      geometry: z.discriminatedUnion('type', [
        z.object({ type: z.literal('Polygon'), coordinates: Rings }),
        z.object({ type: z.literal('MultiPolygon'), coordinates: z.array(Rings) }),
      ]),
    }),
  ),
});

export type Row = z.infer<typeof Collection>['features'][number] & { file: number };

type Geometry = Row['geometry'];

const polygons = (g: Geometry): Polygons => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const psgc = (code: number): string => String(code).padStart(10, '0');

const feature = (area: Area, geometry: Geometry): object => ({
  type: 'Feature',
  properties: { psgc: area.psgc.code, name: area.name, type: area.type },
  geometry,
});

const layer = (name: string, features: object[]): { name: string; features: number; text: string } => ({
  name,
  features: features.length,
  text: JSON.stringify({
    type: 'FeatureCollection',
    attribution: CREDIT,
    licence: LICENCE,
    mitNotice: MIT_NOTICE,
    disclaimer: DISCLAIMER,
    features,
  }),
});

function expect(what: string, got: number, wanted: number): void {
  if (got !== wanted) throw new Error(`expected ${wanted} ${what}, got ${got}`);
}

export const boundaries: Adapter<Row> = {
  id: 'boundaries',
  title: 'Administrative boundaries',
  source: {
    id: 'faeldon-maps',
    organization: 'James Faeldon (maps of NAMRIA and PSA boundaries via OCHA)',
    landingUrl: 'https://github.com/faeldon/philippines-json-maps',
    termsUrl: null,
    access: 'download',
    status: 'verified',
    cadence: null,
  },
  rights: { status: 'permitted', licence: LICENCE, attribution: CREDIT, note: null },
  period: VERSION,
  coverage: 'Iloilo Province and the City of Iloilo, reported separately',
  gaps: [
    'No geometry was repaired',
    'The province outline is derived by dissolving its 43 municipalities and component city',
    'PSGC codes are not yet reconciled with the PSA publication',
    'Boundaries are simplified and approximate',
    'Guimaras is not included',
  ],
  maxDrift: 0,

  discover: () =>
    Object.entries(PINS).map(([path, sha256]) => ({
      url: BASE + path,
      served: 'text/plain',
      mime: 'application/geo+json',
      sha256,
      upstreamRevision: REVISION,
      published: VERSION,
      maxBytes: 1_000_000,
    })),

  parse: (raws) =>
    raws.flatMap((raw, file) =>
      Collection.parse(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw.body))).features.map((f) => ({
        ...f,
        file,
      })),
    ),

  normalize(rows, snapshots) {
    const areas: Area[] = [];
    const evidence: Bundle['evidence'] = [];
    const codes = new Set<string>();
    const add = (
      id: string,
      code: number,
      name: string,
      type: Area['type'],
      parentId: string | null,
      file: number,
      field: string,
    ): Area => {
      const area: Area = {
        id,
        name,
        type,
        parentId,
        psgc: { code: psgc(code), version: VERSION, validFrom: null, validTo: null },
      };
      if (codes.has(area.psgc.code)) throw new Error(`duplicate code ${area.psgc.code}`);
      codes.add(area.psgc.code);
      areas.push(area);
      evidence.push({
        recordId: id,
        field,
        snapshotId: snapshots[file].id,
        url: snapshots[file].url,
        locator: `feature ${field}=${code}`,
        originalId: null,
        originalValue: String(code),
        verification: 'unverified',
      });
      return area;
    };
    const check = (row: Row, what: string | number): void => {
      const found = problems(polygons(row.geometry));
      if (found.length > 0) throw new Error(`geometry of ${what}: ${found.join(', ')}`);
    };
    const fileCode = snapshots.map((s) => {
      const match = /bgysubmuns-municity-(\d+)\./.exec(s.url);
      return match ? Number(match[1]) : null;
    });

    const unitFile = fileCode.indexOf(null);
    add('iloilo-province', PROVINCE, 'Iloilo Province', 'province', null, unitFile, 'adm2_psgc');
    const units = new Map<number, { area: Area; geometry: Geometry }>();
    for (const row of rows.filter((r) => fileCode[r.file] === null)) {
      const { adm3_psgc: code, adm3_en: name, geo_level: level } = row.properties;
      if (!name || level === 'Bgy' || (code === CITY && level !== 'City'))
        throw new Error(`unexpected unit feature ${code}`);
      check(row, code);
      const area =
        code === CITY
          ? add('iloilo-city', code, 'City of Iloilo', 'highly_urbanized_city', null, row.file, 'adm3_psgc')
          : add(
              `psgc-${psgc(code)}`,
              code,
              name,
              level === 'City' ? 'component_city' : 'municipality',
              'iloilo-province',
              row.file,
              'adm3_psgc',
            );
      units.set(code, { area, geometry: row.geometry });
    }
    const all = [...units.values()];
    const count = (type: Area['type']): number => all.filter((u) => u.area.type === type).length;
    expect('municipalities', count('municipality'), 42);
    expect('component cities', count('component_city'), 1);
    expect('highly urbanized cities', count('highly_urbanized_city'), 1);

    const parents = new Set<number>();
    let cityBarangays = 0;
    const barangays = rows
      .filter((r) => fileCode[r.file] !== null)
      .map((row) => {
        const { adm3_psgc: parent, adm4_psgc: code, adm4_en: name, geo_level: level } = row.properties;
        if (code === undefined || !name || level !== 'Bgy')
          throw new Error(`unexpected barangay feature in ${parent}`);
        if (parent !== fileCode[row.file]) throw new Error(`barangay ${code} does not match its file`);
        const unit = units.get(parent);
        if (!unit) throw new Error(`barangay ${code} has unknown parent ${parent}`);
        check(row, code);
        parents.add(parent);
        if (parent === CITY) cityBarangays++;
        const area = add(`psgc-${psgc(code)}`, code, name, 'barangay', unit.area.id, row.file, 'adm4_psgc');
        return feature(area, row.geometry);
      });
    for (const code of units.keys()) if (!parents.has(code)) throw new Error(`no barangays for ${code}`);
    expect('province barangays', barangays.length - cityBarangays, 1721);
    expect('City barangays', cityBarangays, 180);

    const province = all.filter((u) => u.area.type !== 'highly_urbanized_city');
    const city = units.get(CITY)!;
    return {
      areas,
      observations: [],
      evidence,
      layers: [
        layer('iloilo-province', [
          feature(areas[0], {
            type: 'MultiPolygon',
            coordinates: dissolve(province.map((u) => polygons(u.geometry))),
          }),
        ]),
        layer('iloilo-city', [feature(city.area, city.geometry)]),
        layer(
          'municipalities',
          province.map((u) => feature(u.area, u.geometry)),
        ),
        layer('barangays', barangays),
      ],
    };
  },
};
