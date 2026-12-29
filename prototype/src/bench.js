// Benchmark mode (BILO-008). Loaded only with ?bench, after the map has loaded.
import { frameStats } from './lib.js'

const FLIGHT_MS = 2500
const ROTATE_MS = 5000

const { map, goTo, suspend } = window.__proto
const panel = document.querySelector('.panel')

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function sample(ms) {
  const deltas = []
  let start
  let last
  return new Promise((resolve) => {
    requestAnimationFrame(function tick(t) {
      if (start === undefined) start = t
      else deltas.push(t - last)
      last = t
      if (t - start < ms) requestAnimationFrame(tick)
      else resolve(deltas)
    })
  })
}

async function phase(name, ms, move) {
  move()
  const deltas = await sample(ms)
  return { name, pop: map.getLayoutProperty('area-pop', 'visibility') === 'visible', ...frameStats(deltas) }
}

function environment() {
  const gl = map.getCanvas().getContext('webgl2')
  const info = gl?.getExtension('WEBGL_debug_renderer_info')
  return {
    date: new Date().toISOString(),
    userAgent: navigator.userAgent,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    devicePixelRatio: window.devicePixelRatio,
    renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null,
    hardwareConcurrency: navigator.hardwareConcurrency ?? null,
    deviceMemory: navigator.deviceMemory ?? null,
    effectiveType: navigator.connection?.effectiveType ?? null,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  }
}

function network() {
  const entries = performance.getEntriesByType('resource')
  const total = (key) => entries.reduce((sum, e) => sum + e[key], 0)
  return {
    resources: entries.length,
    transferSize: total('transferSize'),
    decodedBodySize: total('decodedBodySize'),
    areasDecodedBytes: entries.find((e) => e.name.endsWith('/data/areas.geojson'))?.decodedBodySize ?? null,
  }
}

async function run() {
  const env = environment()
  const warnings = []
  if (env.reducedMotion) warnings.push('Reduced motion is on: flights jump, so the flight phases are invalid.')
  let hidden = document.hidden
  const onVisibility = () => {
    hidden ||= document.hidden
  }
  document.addEventListener('visibilitychange', onVisibility)
  suspend(true)
  try {
    // start away from chapter 0 so that its flight really moves the camera
    goTo(2)
    await wait(FLIGHT_MS + 500)
    const phases = []
    for (const i of [0, 1, 2]) phases.push(await phase(`flight-${i}`, FLIGHT_MS, () => goTo(i)))
    await wait(500)
    phases.push(
      await phase('sustained-rotation', ROTATE_MS, () => {
        map.setLayoutProperty('area-pop', 'visibility', 'visible')
        map.rotateTo(map.getBearing() + 90, { duration: ROTATE_MS, easing: (t) => t, essential: true })
      }),
    )
    if (hidden) warnings.push('The page was hidden during the run: results are invalid.')
    return {
      ...env,
      warnings,
      usedJSHeapSize: performance.memory?.usedJSHeapSize ?? null,
      phases,
      network: network(),
    }
  } finally {
    document.removeEventListener('visibilitychange', onVisibility)
    const on = document.querySelector('#pop').checked
    map.setLayoutProperty('area-pop', 'visibility', on ? 'visible' : 'none')
    suspend(false)
  }
}

const button = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Run benchmark' })
const output = Object.assign(document.createElement('textarea'), { readOnly: true, rows: 8, hidden: true })
output.setAttribute('aria-label', 'Benchmark results (JSON)')
const copy = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Copy', hidden: true })

button.addEventListener('click', async () => {
  button.disabled = true
  // hidden while running: the panel height feeds the camera padding
  output.hidden = copy.hidden = true
  try {
    output.value = JSON.stringify(await run(), null, 2)
    copy.textContent = 'Copy'
    copy.hidden = false
  } catch (error) {
    output.value = `Benchmark failed: ${error.message}`
  }
  output.hidden = false
  button.disabled = false
})

copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(output.value)
    copy.textContent = 'Copied'
  } catch {
    output.select()
  }
})

panel.append(button, output, copy)
