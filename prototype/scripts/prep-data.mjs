import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CITY, joinAreas, parseCsv, populationByCode } from '../src/lib.js'

const SOURCES = {
  zip: {
    url: 'https://github.com/faeldon/philippines-json-maps/releases/download/v1.1.1/geojson-medres.zip',
    sha256: 'ecf499258fd0fb03660af60332a0025aec985fc71076617ea78259715517b974',
    licence: 'CC BY 3.0 IGO (boundaries); MIT (matching and simplification)',
  },
  csv: {
    url: 'https://raw.githubusercontent.com/faeldon/philippines-psgc-shapefiles/958e44cf67532cc687adaab37c71a1f7d27ae153/data/psgc/2026-3q/psgc.csv',
    sha256: '83cbac96063b9227994b5fd17f791a3ac9ddac76427b3b01c3fe5a2a9f2f796b',
    licence: 'MIT (mirror); PSA population terms not verified',
  },
  license: {
    url: 'https://raw.githubusercontent.com/faeldon/philippines-json-maps/c723de5be61a2445cb1494d4f8c00ec211a30601/LICENSE',
    sha256: '7bca66447821ccfa0420dab40653def7da5ea7aae295c8a6da858d2cbe31fabe',
    licence: 'MIT',
  },
}
const PROVINCE_PSGC = 603000000
const root = new URL('../', import.meta.url)

const files = {}
for (const [key, { url, sha256 }] of Object.entries(SOURCES)) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} fetching ${url}`)
  const body = Buffer.from(await res.arrayBuffer())
  const actual = createHash('sha256').update(body).digest('hex')
  if (actual !== sha256) throw new Error(`sha256 mismatch for ${url}: got ${actual}`)
  files[key] = body
}

const dir = mkdtempSync(join(tmpdir(), 'betteriloilo-'))
let municities, provdists
try {
  const zip = join(dir, 'medres.zip')
  writeFileSync(zip, files.zip)
  const read = (entry) => JSON.parse(execFileSync('unzip', ['-p', zip, entry], { maxBuffer: 64 << 20 })).features
  municities = read('geojson/provdists/medres/municities-provdist-603000000.0.01.json')
  provdists = read('geojson/regions/medres/provdists-region-600000000.0.01.json')
} finally {
  rmSync(dir, { recursive: true, force: true })
}

const areas = joinAreas(municities, populationByCode(parseCsv(files.csv.toString('utf8'))))
const cities = areas.filter((a) => a.properties.scope === 'city')
const provinceTotal = areas
  .filter((a) => a.properties.scope === 'province')
  .reduce((sum, a) => sum + a.properties.population, 0)
assert.equal(areas.length, 44)
assert.equal(cities.length, 1)
assert.equal(cities[0].properties.psgc, CITY)
assert.equal(cities[0].properties.population, 473728)
assert.equal(provinceTotal, 2082616)

const region = provdists
  .filter((f) => f.properties.adm2_psgc !== PROVINCE_PSGC)
  .map((f) => ({ type: 'Feature', geometry: f.geometry, properties: {} }))
assert.equal(region.length, 4)

const collection = (features) => JSON.stringify({ type: 'FeatureCollection', features })
mkdirSync(new URL('data/', root), { recursive: true })
writeFileSync(new URL('data/areas.geojson', root), collection(areas))
writeFileSync(new URL('data/region.geojson', root), collection(region))
writeFileSync(new URL('data/LICENSE-faeldon.txt', root), files.license)

const retrieved = new Date().toISOString().slice(0, 10)
const manifest = {
  sources: Object.values(SOURCES).map((s) => ({ ...s, retrieved })),
  censusDate: '2024-07-01',
  counts: { areas: areas.length, cities: cities.length, region: region.length },
  totals: { province: provinceTotal, city: cities[0].properties.population },
  credits: [
    'Boundaries: NAMRIA and PSA via OCHA COD-AB (CC BY 3.0 IGO); PSGC matching and simplification by James Faeldon (MIT). Modified.',
    'Population: Philippine Statistics Authority, 2024 Census of Population (as of 1 July 2024), via the philippines-psgc-shapefiles mirror (MIT).',
  ],
  limitations: [
    'PSGC codes come from a mirror and are provisional.',
    'PSA population terms of use are not verified.',
    'Population was taken from the mirror, not from OpenSTAT.',
  ],
}
writeFileSync(new URL('manifest.json', root), `${JSON.stringify(manifest, null, 2)}\n`)
console.log(`areas ${areas.length} / province ${provinceTotal} / city ${cities[0].properties.population}`)
