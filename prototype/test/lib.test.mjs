import assert from 'node:assert/strict'
import { test } from 'node:test'
import { joinAreas, padCode, parseCsv, popClass, populationByCode, svgPath } from '../src/lib.js'

// All fixtures below are fake data.
const geometry = { type: 'Polygon', coordinates: [[[0, 0], [1, 1], [1, 0], [0, 0]]] }
const feature = (adm3, adm2 = 603000000) => ({
  type: 'Feature',
  geometry,
  properties: { adm2_psgc: adm2, adm3_psgc: adm3, adm3_en: ' Fake ', geo_level: 'Mun' },
})

test('padCode restores the leading zero', () => {
  assert.equal(padCode(603001000), '0603001000')
})

test('joinAreas joins population and keeps geometry', () => {
  const [a] = joinAreas([feature(603001000)], new Map([['0603001000', 5]]))
  assert.deepEqual(a.properties, { psgc: '0603001000', name: 'Fake', type: 'Mun', scope: 'province', population: 5 })
  assert.equal(a.geometry, geometry)
})

test('the city gets scope city although its adm2_psgc is the province', () => {
  const [a] = joinAreas([feature(631000000)], new Map([['0631000000', 5]]))
  assert.equal(a.properties.scope, 'city')
})

test('missing population throws naming the code', () => {
  assert.throws(() => joinAreas([feature(603001000)], new Map()), /0603001000/)
})

test('parseCsv handles quoted commas, quoted newlines and doubled quotes', () => {
  assert.deepEqual(parseCsv('a,"b,c","d\ne","f""g",\r\n1,2,3,4,5\n'), [
    ['a', 'b,c', 'd\ne', 'f"g', ''],
    ['1', '2', '3', '4', '5'],
  ])
})

test('populationByCode finds columns by header, skips blanks, rejects bad input', () => {
  const header = ['Name', '2024 Population', '10-digit PSGC']
  assert.deepEqual(
    populationByCode([header, ['x', '12', '0603001000'], ['y', '', '0603002000']]),
    new Map([['0603001000', 12]]),
  )
  assert.throws(() => populationByCode([header, ['x', '1,2', '0603001000']]), /0603001000/)
  assert.throws(() => populationByCode([['Name']]), /header/)
})

test('populationByCode skips a "#N/A" population', () => {
  const header = ['Name', '2024 Population', '10-digit PSGC']
  assert.deepEqual(
    populationByCode([header, ['x', '#N/A', '0990100000'], ['y', '7', '0603001000']]),
    new Map([['0603001000', 7]]),
  )
})

test('popClass breaks', () => {
  assert.deepEqual([29999, 30000, 100000].map(popClass), [0, 1, 4])
})

test('svgPath puts north at top', () => {
  const bbox = [[0, 0], [1, 1]]
  const d = svgPath({ type: 'Polygon', coordinates: [[[0, 1], [0, 0], [0, 1]]] }, bbox, 100)
  const [north, south] = d.match(/-?[\d.]+,-?[\d.]+/g).map((p) => Number(p.split(',')[1]))
  assert.equal(north, 0)
  assert.ok(south > north)
  assert.equal(svgPath({ type: 'MultiPolygon', coordinates: [geometry.coordinates, geometry.coordinates] }, bbox, 100).match(/Z/g).length, 2)
})
