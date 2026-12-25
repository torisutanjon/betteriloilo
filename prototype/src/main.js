import { Map as MapLibreMap, NavigationControl } from 'maplibre-gl'
import { BREAKS, COLORS, METRES_PER_PERSON, popClass, svgPath } from './lib.js'

const REGION = [[121.28, 10.38], [123.38, 12.21]]
const ILOILO = [[122.01, 10.46], [123.38, 11.64]]
const CHAPTERS = [
  { id: 'region', bounds: REGION, pitch: 0, bearing: 0, pop: false },
  { id: 'iloilo', bounds: ILOILO, pitch: 30, bearing: 0, pop: false, zoomBy: -0.3 },
  { id: 'people', bounds: ILOILO, pitch: 55, bearing: -20, pop: true, zoomBy: -0.3 },
]
const SELECTED = '#e6550d'
const GREY = '#c9c9c9'
const TYPES = { Mun: 'Municipality', City: 'City' }
const SCOPES = { city: 'Iloilo City', province: 'Iloilo Province' }

const $ = (selector) => document.querySelector(selector)
const number = (n) => n.toLocaleString('en-PH')

function el(tag, text, attrs = {}) {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  return node
}

function svg(tag, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  return node
}

let map
let ready = false
let areas
let censusDate
let selected = ''
let current = 0
let suspended = false
let userPop = false

function renderStandard(region, manifest) {
  censusDate = new Date(manifest.censusDate).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' })
  const sorted = areas.features.map((f) => f.properties).sort((a, b) => a.name.localeCompare(b.name))

  for (const p of sorted) {
    $('#pick').append(el('option', p.name, { value: p.psgc }))
    const row = el('tr')
    row.append(el('th', p.name, { scope: 'row' }))
    for (const text of [TYPES[p.type] ?? p.type, SCOPES[p.scope], number(p.population), censusDate]) row.append(el('td', text))
    $('#rows').append(row)
  }

  const width = 600
  const [[w, s], [e, n]] = ILOILO
  const height = (width * (n - s)) / ((e - w) * Math.cos((((s + n) / 2) * Math.PI) / 180))
  const flat = svg('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-label': 'Flat map of Iloilo by population. The table below gives the same figures.',
  })
  const path = (geometry, fill) =>
    flat.append(svg('path', { d: svgPath(geometry, ILOILO, width), fill, 'fill-rule': 'evenodd', stroke: '#555', 'stroke-width': 0.5 }))
  for (const f of region.features) path(f.geometry, GREY)
  for (const f of areas.features) path(f.geometry, COLORS[popClass(f.properties.population)])
  $('#flat').append(flat)

  const list = el('ul')
  COLORS.forEach((color, i) => {
    const range =
      i === 0 ? `Under ${number(BREAKS[0])}`
        : i === BREAKS.length ? `${number(BREAKS[i - 1])} and over`
          : `${number(BREAKS[i - 1])} to ${number(BREAKS[i] - 1)}`
    const item = el('li')
    const swatch = el('span', '', { class: 'swatch', 'aria-hidden': 'true' })
    swatch.style.background = color
    item.append(swatch, range)
    list.append(item)
  })
  $('#legend').append(
    list,
    el('p', `2024 Census, as of ${censusDate}`),
    el('p', `Height: 1,000 people = ${METRES_PER_PERSON * 1000} m on the map. Not terrain; no terrain data is shown.`),
    el('p', 'Grey areas are neighbouring provinces, not covered.'),
    el('p', `Iloilo Province total: ${number(manifest.totals.province)}`),
    el('p', `Iloilo City total: ${number(manifest.totals.city)}`),
  )

  const licence = el('p')
  licence.append(el('a', 'Boundary repository licence', { href: './data/LICENSE-faeldon.txt' }))
  $('#credits').append(
    el('h2', 'Credits'),
    ...manifest.credits.map((text) => el('p', text)),
    ...manifest.limitations.map((text) => el('p', text)),
    licence,
  )
}

const setState = (psgc, on) => {
  if (ready && psgc) map.setFeatureState({ source: 'areas', id: psgc }, { selected: on })
}

function select(psgc) {
  setState(selected, false)
  selected = psgc
  setState(selected, true)
  $('#pick').value = psgc
  const p = areas.features.find((f) => f.properties.psgc === psgc)?.properties
  $('#detail').replaceChildren(
    ...(p
      ? [
          el('strong', p.name),
          el('p', `${TYPES[p.type] ?? p.type}, ${SCOPES[p.scope]}`),
          el('p', `Population ${number(p.population)}, as of ${censusDate}`),
        ]
      : []),
  )
}

function setPop(on) {
  $('#pop').checked = on
  if (ready) map.setLayoutProperty('area-pop', 'visibility', on ? 'visible' : 'none')
}

function goTo(i) {
  const { bounds, pitch, bearing, pop, zoomBy = 0 } = CHAPTERS[i]
  // keep the area clear of the panel: bottom sheet on narrow screens, right column otherwise
  const panel = $('.panel')
  const narrow = window.innerWidth < 700
  const padding = {
    top: 20,
    left: 20,
    bottom: narrow ? panel.offsetHeight + 20 : 20,
    right: narrow ? 20 : panel.offsetWidth + 20,
  }
  // cameraForBounds ignores pitch (near side magnifies), so pitched chapters zoom out by zoomBy
  const camera = map.cameraForBounds(bounds, { bearing, padding })
  map.flyTo({ ...camera, zoom: camera.zoom + zoomBy, pitch, duration: 2500 })
  if (!userPop) setPop(pop)
}

function style(region) {
  const byPopulation = ['step', ['get', 'population'], COLORS[0], ...BREAKS.flatMap((b, i) => [b, COLORS[i + 1]])]
  const color = ['case', ['boolean', ['feature-state', 'selected'], false], SELECTED, byPopulation]
  return {
    version: 8,
    sources: {
      areas: { type: 'geojson', data: areas, promoteId: 'psgc' },
      region: { type: 'geojson', data: region },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#eef3f6' } },
      { id: 'region-fill', type: 'fill', source: 'region', paint: { 'fill-color': GREY } },
      { id: 'area-fill', type: 'fill', source: 'areas', paint: { 'fill-color': color } },
      { id: 'area-line', type: 'line', source: 'areas', paint: { 'line-color': '#333', 'line-width': 0.7 } },
      {
        id: 'area-pop',
        type: 'fill-extrusion',
        source: 'areas',
        layout: { visibility: 'none' },
        paint: { 'fill-extrusion-color': color, 'fill-extrusion-height': ['*', ['get', 'population'], METRES_PER_PERSON] },
      },
    ],
  }
}

function noMap() {
  $('#status').textContent = '3D map unavailable. Use the flat map and table below.'
  $('#map').hidden = true
  $('#pop').disabled = true
}

function startMap(region) {
  if (!document.createElement('canvas').getContext('webgl2')) return noMap()
  try {
    map = new MapLibreMap({
      container: 'map',
      style: style(region),
      bounds: REGION,
      attributionControl: false,
      scrollZoom: false,
      cooperativeGestures: true,
    })
  } catch {
    return noMap()
  }
  map.addControl(new NavigationControl(), 'top-right')

  map.on('click', (e) => {
    const [hit] = map.queryRenderedFeatures(e.point, { layers: ['area-pop', 'area-fill'] })
    if (hit) select(hit.properties.psgc)
  })
  map.on('movestart', (e) => {
    if (!e.originalEvent) return
    suspended = true
    $('#resume').hidden = false
  })
  map.on('webglcontextlost', () => {
    $('#status').textContent = '3D map paused: graphics context lost.'
    $('#map').hidden = true
  })
  map.on('webglcontextrestored', () => {
    $('#status').textContent = ''
    $('#map').hidden = false
    // the restored style drops feature state, so put the selection back
    map.once('idle', () => setState(selected, true))
  })
  const resume = () => {
    suspended = false
    $('#resume').hidden = true
    goTo(current)
  }
  $('#resume').addEventListener('click', resume)
  document.querySelectorAll('.panel nav a').forEach((link, i) => {
    link.addEventListener('click', () => {
      if (!ready) return
      current = i
      resume()
    })
  })
  window.addEventListener('resize', () => {
    if (!ready || suspended) return
    map.resize()
    goTo(current)
  })

  map.on('load', () => {
    ready = true
    setState(selected, true)
    setPop($('#pop').checked)
    const sections = [...document.querySelectorAll('[data-chapter]')]
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          current = sections.indexOf(entry.target)
          if (!suspended) goTo(current)
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    for (const section of sections) observer.observe(section)
    if (new URLSearchParams(location.search).has('bench')) import('./bench.js')
  })

  // BILO-008 benchmark hook; suspend stops scroll and resize from moving the camera
  const suspend = (on) => {
    suspended = on
    $('#resume').hidden = true
  }
  window.__proto = { map, goTo, suspend }
}

async function getJson(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  return res.json()
}

async function main() {
  let region
  let manifest
  try {
    ;[areas, region, manifest] = await Promise.all(['./data/areas.geojson', './data/region.geojson', './manifest.json'].map(getJson))
  } catch {
    $('#status').textContent = 'Data missing: run yarn data'
    return
  }
  renderStandard(region, manifest)
  $('#pick').addEventListener('change', (e) => select(e.target.value))
  $('#pop').addEventListener('change', (e) => {
    userPop = true
    setPop(e.target.checked)
  })
  startMap(region)
}

main()
