'use client';

import type { AddLayerObject, Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { isHazard, LAYERS, parseState, toQuery } from '../../lib/explorer.ts';
import type { State } from '../../lib/explorer.ts';
import { HAZARD_COLOURS } from '../../lib/format.ts';
import { CLASSES } from '../../lib/story.ts';
import { en } from '../../lib/strings.ts';
import { checkTiles, showHazard, style } from '../hazards/map.tsx';
import { loadMapLibre } from '../maplibre.ts';
import { recordLayers } from '../story-map.tsx';

type LayerName = (typeof LAYERS)[number];
type Overlay = 'barangays' | 'culture' | 'terminals' | 'roads';
type Bounds = [number, number, number, number];
type Props = {
  units: { psgc: string; name: string; bounds: Bounds }[];
  holes: [number, number][][];
  counts: Record<string /* 'all'|year */, Record<string, number>>;
  tiles: string[];
  children: ReactNode;
};
type Point = { name: string; kind: string; osmId: string | null };

const OVERLAYS: Record<Overlay, { path: string; colour: string; layer: AddLayerObject }> = {
  barangays: {
    path: 'boundaries/barangays.geojson',
    colour: '#8a7f6a',
    layer: { id: 'barangays', type: 'line', source: 'barangays', paint: { 'line-color': '#8a7f6a', 'line-width': 0.5 } },
  },
  culture: {
    path: 'culture/culture-places.geojson',
    colour: '#7a3000',
    layer: {
      id: 'culture',
      type: 'circle',
      source: 'culture',
      paint: { 'circle-color': '#7a3000', 'circle-radius': 6, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 },
    },
  },
  terminals: {
    path: 'transport/terminals.geojson',
    colour: '#0b4f9c',
    layer: {
      id: 'terminals',
      type: 'circle',
      source: 'terminals',
      paint: { 'circle-color': '#0b4f9c', 'circle-radius': 6, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 },
    },
  },
  roads: {
    path: 'transport/main-roads.geojson',
    colour: '#555555',
    layer: { id: 'roads', type: 'line', source: 'roads', paint: { 'line-color': '#555555', 'line-width': 2 } },
  },
};
const POINTS = ['culture', 'terminals'];
const isOverlay = (layer: string): layer is Overlay => layer in OVERLAYS;

// Makes the map match the state. A source is added only when its layer is first turned on.
function apply(map: MapLibreMap, state: State, counts: Props['counts'], shown: { hazard: string | null }): void {
  const hazard = state.layers.find(isHazard) ?? null;
  if (hazard !== shown.hazard) {
    shown.hazard = hazard;
    showHazard(map, hazard);
    // Tiles exist only at zoom 10: a blank map further out must not read as no hazard.
    map.setMinZoom(hazard ? 10 : 8);
  }
  for (const [id, { path, layer }] of Object.entries(OVERLAYS)) {
    const on = state.layers.includes(id as Overlay);
    if (on && !map.getSource(id)) {
      map.addSource(id, { type: 'geojson', data: `/data/public/${path}` });
      // Lines go under the unit outlines and points on top.
      map.addLayer(layer, layer.type === 'line' ? 'unit-lines' : undefined);
    } else if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  }
  for (const id of ['records', 'records-city']) if (map.getLayer(id)) map.removeLayer(id);
  if (state.layers.includes('records'))
    for (const layer of recordLayers(counts[state.year ?? 'all'] ?? null))
      map.addLayer(layer, map.getLayer('hazard') ? 'hazard' : 'mask');
  for (const source of ['units', 'city'])
    map.setFilter(`${source}-selected`, ['==', ['get', 'psgc'], state.place ?? '']);
}

// Shows one unit, or all of Iloilo.
function fit(map: MapLibreMap, units: Props['units'], psgc: string | null): void {
  const of = units.filter((u) => psgc === null || u.psgc === psgc).map((u) => u.bounds);
  map.fitBounds(
    [
      Math.min(...of.map((b) => b[0])),
      Math.min(...of.map((b) => b[1])),
      Math.max(...of.map((b) => b[2])),
      Math.max(...of.map((b) => b[3])),
    ],
    { padding: 16, animate: false },
  );
}

export function Explorer({ units, holes, counts, tiles, children }: Props): ReactElement {
  const [mode, setMode] = useState<'static' | 'live' | 'lost'>('static');
  const [failed, setFailed] = useState(false);
  const [state, setState] = useState<State | null>(null);
  const [point, setPoint] = useState<Point | null>(null);
  const [loading, setLoading] = useState(false);
  const [broken, setBroken] = useState({ hazard: false, other: false });
  const box = useRef<HTMLElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const shown = useRef<{ hazard: string | null }>({ hazard: null });
  const t = en.explorer;
  const years = Object.keys(counts)
    .filter((y) => y !== 'all')
    .toSorted((a, b) => b.localeCompare(a));

  useEffect(() => {
    let cancelled = false;
    let loaded = false;
    const start = async (): Promise<void> => {
      // Any failure before the first load leaves the flat map in place.
      try {
        const maplibre = await loadMapLibre();
        if (cancelled || !box.current) return;
        checkTiles(maplibre, tiles);
        // Read before MapLibre writes its own view to the hash.
        const shared = new URLSearchParams(window.location.hash.slice(1)).has('v');
        const created = new maplibre.Map({
          container: box.current,
          style: style(holes),
          center: [122.6, 11],
          zoom: 9,
          minZoom: 8,
          maxBounds: [
            [121.9, 10.35],
            [123.5, 11.75],
          ],
          hash: 'v',
          dragRotate: false,
          pitchWithRotate: false,
          cooperativeGestures: true,
          attributionControl: false,
        });
        created.touchZoomRotate.disableRotation();
        map.current = created;
        shown.current = { hazard: null };
        created.on('error', (event) => {
          if (!loaded) setFailed(true);
          else if ((event as { sourceId?: string }).sourceId === 'hazard') setBroken((b) => ({ ...b, hazard: true }));
          else setBroken((b) => ({ ...b, other: true }));
        });
        created.on('load', () => {
          loaded = true;
          for (const source of ['units', 'city']) {
            // Invisible, so that a click anywhere in a unit finds it.
            created.addLayer({ id: `${source}-hit`, type: 'fill', source, paint: { 'fill-opacity': 0 } });
            created.addLayer({
              id: `${source}-selected`,
              type: 'line',
              source,
              paint: { 'line-color': '#b34700', 'line-width': 4 },
              filter: ['==', ['get', 'psgc'], ''],
            });
          }
          const initial = parseState(
            window.location.search,
            units.map((u) => u.psgc),
            Object.keys(counts).filter((y) => y !== 'all'),
          );
          setMode('live');
          setState(initial);
          if (!shared) fit(created, units, initial.place);
        });
        created.on('click', (event) => {
          const points = POINTS.filter((id) => created.getLayer(id));
          const [found] = points.length > 0 ? created.queryRenderedFeatures(event.point, { layers: points }) : [];
          if (found) {
            const { name, kind, osmId } = found.properties;
            const valid = typeof osmId === 'string' && /^(node|way|relation)\/\d+$/.test(osmId);
            setPoint({ name: String(name), kind: String(kind).replaceAll('_', ' '), osmId: valid ? osmId : null });
            return;
          }
          setPoint(null);
          const [unit] = created.queryRenderedFeatures(event.point, { layers: ['units-hit', 'city-hit'] });
          const psgc: unknown = unit?.properties.psgc;
          if (typeof psgc === 'string') setState((s) => s && { ...s, place: psgc });
        });
        created.on('movestart', () => setLoading(true));
        created.on('idle', () => setLoading(false));
        created.on('webglcontextlost', () => setMode('lost'));
        created.on('webglcontextrestored', () => setMode('live'));
      } catch {
        setFailed(true);
      }
    };
    void start();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, [units, holes, counts, tiles]);

  useEffect(() => {
    if (!state || !map.current) return;
    apply(map.current, state, counts, shown.current);
    // After apply, which can move the map. With the current history.state, Next leaves the URL alone;
    // otherwise it writes back an old hash later.
    window.history.replaceState(window.history.state, '', window.location.pathname + toQuery(state) + window.location.hash);
  }, [state, counts]);

  const toggle = (layer: LayerName, on: boolean): void => {
    if (!state) return;
    const rest = state.layers.filter((l) => l !== layer && !(isHazard(layer) && isHazard(l)));
    const layers = LAYERS.filter((l) => (on && l === layer) || rest.includes(l));
    setState({ ...state, layers });
    setLoading(true);
    if (isHazard(layer)) setBroken((b) => ({ ...b, hazard: false }));
    setPoint(null);
  };

  const live = mode === 'live' && !failed && state !== null;
  const hazard = state?.layers.find(isHazard) ?? null;
  const available = LAYERS.filter(
    (l) => (l !== 'records' || years.length > 0) && (!isHazard(l) || tiles.length > 0),
  );
  const name = (layer: LayerName): string => (isHazard(layer) ? en.hazards.layers[layer].name : t.layers[layer]);
  const selected = units.find((u) => u.psgc === state?.place);
  const swatch = (colour: string, label: string): ReactElement => (
    <li key={label}>
      <span style={{ background: colour }} />
      {label}
    </li>
  );

  return (
    <>
      {!live && children}
      {live && (
        <>
          <fieldset className="layers">
            <legend>{t.layersTitle}</legend>
            {available.map((layer) => (
              <label key={layer}>
                <input
                  type="checkbox"
                  value={layer}
                  checked={state.layers.includes(layer)}
                  onChange={(event) => toggle(layer, event.target.checked)}
                />{' '}
                {name(layer)}
              </label>
            ))}
          </fieldset>
          <p>
            <label>
              {t.place}{' '}
              <select
                name="place"
                value={state.place ?? ''}
                onChange={(event) => {
                  const place = event.target.value || null;
                  setState({ ...state, place });
                  if (map.current) fit(map.current, units, place);
                }}
              >
                <option value="">{t.anyPlace}</option>
                {units.map((u) => (
                  <option key={u.psgc} value={u.psgc}>
                    {u.name}
                  </option>
                ))}
              </select>
            </label>{' '}
            {years.length > 0 && (
              <label>
                {t.year}{' '}
                <select
                  name="year"
                  value={state.year ?? ''}
                  onChange={(event) => setState({ ...state, year: event.target.value || null })}
                >
                  <option value="">{t.allYears}</option>
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </p>
          {selected && (
            <p>
              <Link href={`/places/${selected.psgc}/`} prefetch={false}>
                {t.placePage(selected.name)}
              </Link>
              {state.layers.includes('records') &&
                `: ${en.infrastructure.records(counts[state.year ?? 'all']?.[selected.psgc] ?? 0)}`}
            </p>
          )}
        </>
      )}
      <output>
        {[
          live && hazard && en.hazards.showing(en.hazards.layers[hazard].name),
          live && loading && (hazard ? en.hazards.loading : t.loading),
          broken.hazard && hazard && en.hazards.failed,
          broken.other && t.failed,
        ]
          .filter(Boolean)
          .join('. ')}
      </output>
      {/* Kept in place while loading: MapLibre needs its size. */}
      {!failed && <section ref={box} className="hazard-map" aria-label={en.map} hidden={mode === 'lost'} />}
      {live && point && (
        <section aria-label={t.selected}>
          <h2>{point.name}</h2>
          <p>{point.kind}</p>
          {point.osmId && (
            <p>
              <a href={`https://www.openstreetmap.org/${point.osmId}`}>{t.osm}</a>
            </p>
          )}
          <button type="button" onClick={() => setPoint(null)}>
            {t.close}
          </button>
        </section>
      )}
      {live && state.layers.length > 0 && (
        <>
          <h2>{t.legend}</h2>
          {hazard && (
            <ul>
              {en.hazards.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
          {state.layers.map((layer) => (
            <section key={layer}>
              <h3>{name(layer)}</h3>
              <ul className="classes">
                {isOverlay(layer) && swatch(OVERLAYS[layer].colour, t.layers[layer])}
                {layer === 'records' && CLASSES.map((c) => swatch(c.color, c.label))}
                {isHazard(layer) &&
                  en.hazards.layers[layer].classes.map((label, i) => swatch(HAZARD_COLOURS[i], label))}
              </ul>
              {layer === 'records' && <p>{en.story.scenes.building.limits}</p>}
              {isHazard(layer) && <p>{en.hazards.layers[layer].note}</p>}
              {isOverlay(layer) && (
                <a href={`/data/public/${OVERLAYS[layer].path}`} download>
                  {t.download(t.layers[layer])}
                </a>
              )}
              {layer === 'records' && (
                <a href="/data/public/budget-gaa.json" download>
                  {t.download(t.layers.records)}
                </a>
              )}
              {isHazard(layer) && <Link href="/data/" prefetch={false}>
                  {t.hazardData(name(layer))}
                </Link>}
            </section>
          ))}
        </>
      )}
    </>
  );
}
