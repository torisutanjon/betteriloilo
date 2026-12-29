export const CITY = '0631000000'
export const BREAKS = [30000, 50000, 75000, 100000]
export const COLORS = ['#d0e1f2', '#94c4df', '#4a98c9', '#1764ab', '#08306b']
export const METRES_PER_PERSON = 0.025 // ponytail: visual scale knob, tune by eye

export const padCode = (n) => String(n).padStart(10, '0')

export function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') field += c
      else if (text[i + 1] === '"') field += text[++i]
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n') {
      rows.push([...row, field])
      row = []
      field = ''
    } else if (c !== '\r') field += c
  }
  if (field || row.length) rows.push([...row, field])
  return rows
}

export function populationByCode(rows) {
  const [header, ...body] = rows
  const code = header.indexOf('10-digit PSGC')
  const population = header.indexOf('2024 Population')
  if (code < 0 || population < 0) throw new Error('missing CSV header')
  const map = new Map()
  for (const row of body) {
    const value = (row[population] ?? '').trim()
    if (!value || value === '#N/A') continue
    if (!/^\d+$/.test(value)) throw new Error(`non-integer population "${value}" for ${row[code]}`)
    map.set(row[code], Number(value))
  }
  return map
}

export function joinAreas(features, pop) {
  return features.map(({ geometry, properties }) => {
    const psgc = padCode(properties.adm3_psgc)
    if (!pop.has(psgc)) throw new Error(`no population for ${psgc}`)
    return {
      type: 'Feature',
      geometry,
      properties: {
        psgc,
        name: properties.adm3_en.trim(),
        type: properties.geo_level,
        scope: psgc === CITY ? 'city' : 'province',
        population: pop.get(psgc),
      },
    }
  })
}

export const popClass = (n) => BREAKS.filter((b) => n >= b).length

export function svgPath(geometry, [[w, s], [e, n]], width) {
  const cos = Math.cos((((s + n) / 2) * Math.PI) / 180)
  const scale = width / ((e - w) * cos)
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return polygons
    .flat()
    .map((ring) => `M${ring.map(([lon, lat]) => `${(lon - w) * cos * scale},${(n - lat) * scale}`).join('L')}Z`)
    .join('')
}

export function frameStats(deltasMs) {
  const n = deltasMs.length
  if (!n) throw new Error('no frames')
  const sorted = [...deltasMs].sort((a, b) => a - b)
  const mean = sorted.reduce((sum, d) => sum + d, 0) / n
  return {
    frames: n,
    medianMs: (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2,
    p95Ms: sorted[Math.ceil(n * 0.95) - 1],
    fps: Math.round(10000 / mean) / 10,
    longFrames: sorted.filter((d) => d > 50).length,
  }
}
