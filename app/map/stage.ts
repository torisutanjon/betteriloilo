// The 3D layers of /map/, on top of darkStyle().
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap, MapOptions } from 'maplibre-gl';
import { areas, fitView, labels, spikes } from '../../lib/shapes.ts';
import type { Shape } from '../../lib/shapes.ts';

type Bounds = [number, number, number, number];

export const COLOURS = { sea: '#08286e', land: '#123a86', outline: '#8a95aa', selected: '#66a3f3' };
export const RAMP = ['#C9574F', '#E07A3F', '#F2A93B', '#FFE08A']; // by quarter of the tallest
export const classOf = (share: number): string => RAMP[Math.min(3, Math.floor(share * 4))];
export type Form = 'spikes' | 'blocks';

const WORLD: [number, number][] = [
  [-180, -85],
  [180, -85],
  [180, 85],
  [-180, 85],
  [-180, -85],
];
const LABEL = { 'text-color': '#f4f7fc', 'text-halo-color': COLOURS.sea, 'text-halo-width': 1.5 };

// Same source and layer ids as style() in app/hazards/map.tsx, because showHazard() inserts below 'mask'.
export function darkStyle(holes: [number, number][][]): MapOptions['style'] {
  return {
    version: 8,
    light: { anchor: 'viewport', intensity: 0.3 },
    sources: {
      units: { type: 'geojson', data: '/data/public/boundaries/municipalities.geojson' },
      city: { type: 'geojson', data: '/data/public/boundaries/iloilo-city.geojson' },
      // One point per unit, filled once the boundaries are read.
      names: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      // Everything outside Iloilo.
      mask: {
        type: 'geojson',
        data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [WORLD, ...holes] } },
      },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': COLOURS.land } },
      { id: 'mask', type: 'fill', source: 'mask', paint: { 'fill-color': COLOURS.sea } },
      { id: 'unit-lines', type: 'line', source: 'units', paint: { 'line-color': COLOURS.outline, 'line-width': 1 } },
      { id: 'city-line', type: 'line', source: 'city', paint: { 'line-color': COLOURS.outline, 'line-width': 2 } },
      {
        id: 'units-labels',
        type: 'symbol',
        source: 'names',
        layout: { 'text-field': ['get', 'name'], 'text-size': 12, 'text-padding': 8 },
        paint: LABEL,
      },
    ],
  };
}

const V: ExpressionSpecification = ['coalesce', ['feature-state', 'v'], 0];
const ramp = (at: ExpressionSpecification): ExpressionSpecification => [
  'step',
  at,
  RAMP[0],
  0.25,
  RAMP[1],
  0.5,
  RAMP[2],
  0.75,
  RAMP[3],
];
const colour = (at: ExpressionSpecification): ExpressionSpecification => [
  'case',
  ['boolean', ['feature-state', 'selected'], false],
  COLOURS.selected,
  ramp(at),
];
const visible: ExpressionSpecification = ['case', ['>', V, 0], 1, 0]; // no line: nothing stands, the flat land shows

export type Stage = {
  draw(shapes: Shape[], size: number): void; // size: diagonal of what is shown, in metres
  raise(to: Record<string, number>): void;
  select(psgc: string | null): void;
  form(form: Form): void;
  dim(place: string | null): void;
  stop(): void;
};

export function createStage(map: MapLibreMap): Stage {
  for (const id of ['areas', 'spikes'])
    map.addSource(id, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
      promoteId: 'psgc',
      tolerance: 0,
    });

  for (const source of ['units', 'city'])
    map.addLayer({
      id: `dim-${source}`,
      type: 'fill',
      source,
      layout: { visibility: 'none' },
      paint: { 'fill-color': COLOURS.sea, 'fill-opacity': 0.6 },
    });
  for (const source of ['units', 'city'])
    map.addLayer({ id: `${source}-hit`, type: 'fill', source, paint: { 'fill-opacity': 0 } });
  map.addLayer({ id: 'areas-hit', type: 'fill', source: 'areas', paint: { 'fill-opacity': 0 } });
  map.addLayer({
    id: 'areas-line',
    type: 'line',
    source: 'areas',
    paint: {
      'line-color': COLOURS.outline,
      'line-width': ['case', ['boolean', ['feature-state', 'hover'], false], 2.5, 0.6],
    },
  });
  map.addLayer({
    id: 'blocks',
    type: 'fill-extrusion',
    source: 'areas',
    layout: { visibility: 'none' },
    paint: {
      'fill-extrusion-height': 0,
      'fill-extrusion-base': 0,
      'fill-extrusion-color': colour(V),
      'fill-extrusion-opacity': visible,
    },
  });
  map.addLayer({
    id: 'spikes',
    type: 'fill-extrusion',
    source: 'spikes',
    paint: {
      'fill-extrusion-height': 0,
      'fill-extrusion-base': 0,
      'fill-extrusion-color': colour(['*', V, ['get', 'at']]),
      'fill-extrusion-opacity': visible,
    },
  });
  map.addSource('area-names', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'areas-labels',
    type: 'symbol',
    source: 'area-names',
    layout: { 'text-field': ['get', 'name'], 'text-size': 11, visibility: 'none' },
    paint: LABEL,
  });
  map.moveLayer('units-labels');

  let codes: string[] = [];
  let now: Record<string, number> = {};
  let selected: string | null = null;
  let frame = 0;

  const mark = (id: string, state: { v?: number; selected?: boolean }): void => {
    for (const source of ['areas', 'spikes']) map.setFeatureState({ source, id }, state);
  };
  const set = (code: string, v: number): void => {
    if (now[code] === v) return;
    now[code] = v;
    mark(code, { v });
  };

  return {
    draw(shapes, size) {
      cancelAnimationFrame(frame);
      for (const code of codes) mark(code, { v: 0, selected: false });
      codes = shapes.map((s) => s.psgc);
      now = {};
      selected = null;
      // Town codes end in 000 and barangay codes never do.
      const kind = codes.every((code) => code.endsWith('000')) ? 'province' : 'town';
      map.getSource<GeoJSONSource>('areas')?.setData(areas(shapes));
      map.getSource<GeoJSONSource>('area-names')?.setData(labels(shapes));
      map.getSource<GeoJSONSource>('spikes')?.setData(spikes(shapes, RADIUS[kind] * size));
      const height = HEIGHT[kind] * size;
      map.setPaintProperty('blocks', 'fill-extrusion-height', ['*', V, height]);
      map.setPaintProperty('spikes', 'fill-extrusion-height', ['*', V, ['get', 'top'], height]);
      map.setPaintProperty('spikes', 'fill-extrusion-base', ['*', V, ['get', 'foot'], height]);
    },
    raise(to) {
      cancelAnimationFrame(frame);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const code of codes) set(code, to[code] ?? 0);
        return;
      }
      const from = { ...now };
      const order = codes.toSorted((a, b) => (to[a] ?? 0) - (to[b] ?? 0));
      const start = performance.now();
      const step = (time: number): void => {
        let moving = false;
        order.forEach((code, i) => {
          const delay = (400 * i) / Math.max(1, order.length - 1);
          const t = Math.min(1, Math.max(0, (time - start - delay) / 700));
          if (t < 1) moving = true;
          const a = from[code] ?? 0;
          const b = to[code] ?? 0;
          set(code, t === 1 ? b : a + (b - a) * (1 - (1 - t) ** 3));
        });
        if (moving) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    },
    select(psgc) {
      if (selected) mark(selected, { selected: false });
      selected = psgc;
      if (psgc) mark(psgc, { selected: true });
    },
    form(form) {
      for (const id of ['spikes', 'blocks'])
        map.setLayoutProperty(id, 'visibility', id === form ? 'visible' : 'none');
    },
    dim(place) {
      for (const id of ['dim-units', 'dim-city', 'areas-labels'])
        map.setLayoutProperty(id, 'visibility', place ? 'visible' : 'none');
      if (place)
        for (const id of ['dim-units', 'dim-city']) map.setFilter(id, ['!=', ['get', 'psgc'], place]);
    },
    stop() {
      cancelAnimationFrame(frame);
    },
  };
}

const BEARINGS = [-30, -20, -10, 0, 10, 20, 30, 40];

// MapLibre itself skips the flight under reduced motion. A town is its bounds; null is the province.
export function fly(map: MapLibreMap, town: Bounds | null, outline: [number, number][]): void {
  if (town) {
    map.fitBounds(town, {
      pitch: 50,
      bearing: -15,
      duration: 1600,
      padding: { top: 96, right: 32, bottom: 48, left: 32 },
    });
    return;
  }
  const { clientWidth, clientHeight } = map.getContainer();
  const pad =
    clientWidth < 600 ? { top: 72, right: 16, bottom: 44, left: 16 } : { top: 88, right: 32, bottom: 40, left: 32 };
  map.flyTo({ ...fitView(outline, clientWidth, clientHeight, pad, 40, BEARINGS), pitch: 40, duration: 1600 });
}

export const HEIGHT = { town: 0.35, province: 0.38 }; // tallest spike / diagonal: tuned by eye
export const RADIUS = { town: 0.014, province: 0.012 }; // spike base / diagonal: tuned by eye
