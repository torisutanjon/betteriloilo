'use client';

import type { AddLayerObject, GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, ReactElement, ReactNode } from 'react';
import type { Sum } from '../../lib/barangays.ts';
import { isHazard, LAYERS, parseState, toQuery } from '../../lib/explorer.ts';
import type { State } from '../../lib/explorer.ts';
import { HAZARD_COLOURS, peso, pesoShort } from '../../lib/format.ts';
import { en } from '../../lib/strings.ts';
import { OPEN } from '../../lib/search.ts';
import type { Open } from '../../lib/search.ts';
import { diagonal, labels, toShapes } from '../../lib/shapes.ts';
import type { Shape } from '../../lib/shapes.ts';
import { addUp, inYear, shares, valueOf, YEARS } from '../../lib/town.ts';
import type { TownFile } from '../../lib/town.ts';
import { checkTiles, showHazard } from '../hazards/map.tsx';
import { loadMapLibre } from '../maplibre.ts';
import { Panel } from './panel.tsx';
import { COLOURS, createStage, darkStyle, fly, RAMP } from './stage.ts';
import type { Form, Stage } from './stage.ts';

type LayerName = (typeof LAYERS)[number];
type Overlay = 'barangays' | 'culture' | 'terminals' | 'roads';
type Bounds = [number, number, number, number];
type Props = {
  units: { psgc: string; name: string; bounds: Bounds }[];
  holes: [number, number][][];
  totals: Record<string, Record<string /* year or 'all' */, Sum>>;
  tiles: string[];
  children: ReactNode;
};
type Point = { name: string; kind: string; osmId: string | null };

const OVERLAYS: Record<Overlay, { path: string; colour: string; layer: AddLayerObject }> = {
  barangays: {
    path: 'boundaries/barangays.geojson',
    colour: '#B8AC90',
    layer: { id: 'barangays', type: 'line', source: 'barangays', paint: { 'line-color': '#B8AC90', 'line-width': 0.5 } },
  },
  culture: {
    path: 'culture/culture-places.geojson',
    colour: '#F08CC0',
    layer: {
      id: 'culture',
      type: 'circle',
      source: 'culture',
      paint: { 'circle-color': '#F08CC0', 'circle-radius': 6, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 },
    },
  },
  terminals: {
    path: 'transport/terminals.geojson',
    colour: '#7CC4FF',
    layer: {
      id: 'terminals',
      type: 'circle',
      source: 'terminals',
      paint: { 'circle-color': '#7CC4FF', 'circle-radius': 6, 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 },
    },
  },
  roads: {
    path: 'transport/main-roads.geojson',
    colour: '#D9D4C7',
    layer: { id: 'roads', type: 'line', source: 'roads', paint: { 'line-color': '#D9D4C7', 'line-width': 2 } },
  },
};
const POINTS = ['culture', 'terminals'];
const TURN = 'M4 4v5h5M4.6 14a8 8 0 1 0 1.7-7.6L4 9'; // rotate left; mirrored for right
// Top-most first is what MapLibre returns, which is this order: something standing, its flat area, then a unit.
const HITS = ['spikes', 'blocks', 'areas-hit', 'units-hit', 'city-hit'];
const NONE: Sum = { centavos: 0, lines: 0 };
const isOverlay = (layer: string): layer is Overlay => layer in OVERLAYS;

// Makes the map match the state. A source is added only when its layer is first turned on.
function apply(map: MapLibreMap, state: State, shown: { hazard: string | null }): void {
  const hazard = state.layers.find(isHazard) ?? null;
  if (hazard !== shown.hazard) {
    shown.hazard = hazard;
    showHazard(map, hazard);
    // Tiles exist only at zoom 10: a blank map further out must not read as no hazard.
    map.setMinZoom(hazard ? 10 : 7);
  }
  for (const [id, { path, layer }] of Object.entries(OVERLAYS)) {
    const on = state.layers.includes(id as Overlay);
    if (on && !map.getSource(id)) {
      map.addSource(id, { type: 'geojson', data: `/data/public/${path}` });
      // Lines go under the unit outlines and points on top.
      map.addLayer(layer, layer.type === 'line' ? 'unit-lines' : undefined);
    } else if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  }
  for (const source of ['units', 'city'])
    map.setFilter(`${source}-selected`, ['==', ['get', 'psgc'], state.place ?? '']);
}

// The bounds of one unit, or of all of Iloilo.
function boundsOf(units: Props['units'], psgc: string | null): Bounds {
  const of = units.filter((u) => psgc === null || u.psgc === psgc).map((u) => u.bounds);
  return [
    Math.min(...of.map((b) => b[0])),
    Math.min(...of.map((b) => b[1])),
    Math.max(...of.map((b) => b[2])),
    Math.max(...of.map((b) => b[3])),
  ];
}

const boundaries = new Map<string, Promise<Shape[]>>();

function shapesIn(file: string): Promise<Shape[]> {
  let found = boundaries.get(file);
  if (!found) {
    found = fetch(`/data/public/boundaries/${file}.geojson`).then(async (response) => {
      if (!response.ok) throw new Error(`boundaries did not load: ${file}`);
      return toShapes(((await response.json()) as { features: Parameters<typeof toShapes>[0] }).features);
    });
    boundaries.set(file, found);
    // A failure is asked for again next time.
    found.catch(() => boundaries.delete(file));
  }
  return found;
}

// The units of the province, or the barangays of one town: their codes share its first 7 digits.
async function loadShapes(place: string | null): Promise<Shape[]> {
  if (place === null) return (await Promise.all(['municipalities', 'iloilo-city'].map(shapesIn))).flat();
  const all = await shapesIn('barangays');
  return all.filter((s) => s.psgc !== place && s.psgc.slice(0, 7) === place.slice(0, 7));
}

export function Explorer({ units, holes, totals, tiles, children }: Props): ReactElement {
  const [mode, setMode] = useState<'static' | 'live' | 'lost'>('static');
  const [failed, setFailed] = useState(false);
  const [state, setState] = useState<State | null>(null);
  const [loaded, setLoaded] = useState<{ place: string; data: TownFile | 'failed' } | null>(null);
  // A new object for each draw, so that the heights are raised again.
  const [drawn, setDrawn] = useState<{ key: string } | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [form, setForm] = useState<Form>('spikes');
  const [point, setPoint] = useState<Point | null>(null);
  const [loading, setLoading] = useState(false);
  const [broken, setBroken] = useState({ hazard: false, other: false });
  const box = useRef<HTMLElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const stage = useRef<Stage | null>(null);
  const latest = useRef<State | null>(null);
  const shown = useRef<{ hazard: string | null }>({ hazard: null });
  const outline = useMemo(() => holes.flat(), [holes]);
  const describe = useRef<(psgc: string, name: string) => string>((_, name) => name);
  const t = en.explorer;
  const a = en.atlas;

  const place = state?.place ?? null;
  const year = state?.year;
  const metric = state?.metric ?? 'money';
  const hazard = state?.layers.find(isHazard) ?? null;
  const town = place === null ? null : loaded?.place === place ? loaded.data : 'loading';

  // What each unit or barangay in view adds up to.
  const sums = useMemo((): Record<string, Sum & { shared?: number }> => {
    if (year === undefined) return {};
    if (place === null) return Object.fromEntries(units.map((u) => [u.psgc, totals[u.psgc]?.[year] ?? NONE]));
    if (typeof town !== 'object' || !town) return {};
    const view = inYear(town, year);
    const { barangays } = addUp(view.lines, view.twoTowns, town.barangays);
    const own = Object.fromEntries(barangays.map((b) => [b.code, b]));
    return Object.fromEntries(town.barangays.map((b) => [b.code, own[b.code] ?? NONE]));
  }, [units, totals, place, year, town]);
  const largest = Math.max(0, ...Object.values(sums).map((s) => valueOf(s, metric)));
  // A hazard layer flattens the money.
  const values = useMemo(
    () =>
      hazard
        ? {}
        : shares(Object.fromEntries(Object.entries(sums).map(([psgc, sum]) => [psgc, valueOf(sum, metric)]))),
    [sums, metric, hazard],
  );

  useEffect(() => {
    describe.current = (psgc, name) => {
      const sum = sums[psgc] ?? (year === undefined ? undefined : totals[psgc]?.[year]);
      if (!sum) return name;
      if (sum.lines > 0) return a.hover(name, `${peso(sum.centavos)}, ${en.townMoney.count(sum.lines)}`);
      return a.hover(name, sums[psgc]?.shared ? en.townMoney.noOwn : a.noLine);
    };
  }, [sums, totals, year, a]);

  const go = useCallback((next: Partial<State>): void => {
    const from = latest.current;
    if (!from) return;
    const to = { ...from, ...next };
    latest.current = to;
    // With the current history.state, Next leaves the URL alone.
    const write = to.place === from.place ? 'replaceState' : 'pushState';
    window.history[write](window.history.state, '', window.location.pathname + toQuery(to));
    setState(to);
    if (to.place !== from.place) setPoint(null);
  }, []);

  // The URL is the state, with or without WebGL.
  useEffect(() => {
    const read = (): void => {
      const next = parseState(
        window.location.search,
        units.map((u) => u.psgc),
      );
      latest.current = next;
      setState(next);
      setPoint(null);
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, [units]);

  // The header search opens a place here, with no new page. A place we do not draw follows its link.
  useEffect(() => {
    const open = (event: Event): void => {
      const { detail } = event as CustomEvent<Open>;
      if (!latest.current || (detail.place !== null && !units.some((u) => u.psgc === detail.place))) return;
      event.preventDefault();
      go(detail);
    };
    window.addEventListener(OPEN, open);
    return () => window.removeEventListener(OPEN, open);
  }, [units, go]);

  useEffect(() => {
    if (!place) return;
    const abort = new AbortController();
    const load = async (): Promise<void> => {
      try {
        const response = await fetch(`/map/towns/${place}.json`, { signal: abort.signal });
        const data = response.ok ? ((await response.json()) as TownFile | null) : null;
        if (!abort.signal.aborted) setLoaded({ place, data: data ?? 'failed' });
      } catch {
        if (!abort.signal.aborted) setLoaded({ place, data: 'failed' });
      }
    };
    void load();
    return () => abort.abort();
  }, [place]);

  useEffect(() => {
    let cancelled = false;
    let ready = false;
    const start = async (): Promise<void> => {
      // Any failure before the first load leaves the flat map in place.
      try {
        const maplibre = await loadMapLibre();
        if (cancelled || !box.current) return;
        checkTiles(maplibre, tiles);
        const created = new maplibre.Map({
          container: box.current,
          style: darkStyle(holes),
          center: [122.6, 11],
          zoom: 8,
          minZoom: 7,
          maxPitch: 65,
          maxBounds: [
            [120.4, 9.6],
            [125, 12.6],
          ],
          cooperativeGestures: true,
          attributionControl: false,
        });
        map.current = created;
        shown.current = { hazard: null };
        const popup = new maplibre.Popup({ closeButton: false, closeOnClick: false, offset: 12 });
        let hovered: string | null = null;
        const hover = (psgc: string | null): void => {
          if (hovered) created.setFeatureState({ source: 'areas', id: hovered }, { hover: false });
          hovered = psgc;
          if (psgc) created.setFeatureState({ source: 'areas', id: psgc }, { hover: true });
          created.getCanvas().style.cursor = psgc ? 'pointer' : '';
          if (!psgc) popup.remove();
        };
        const hit = (event: MapMouseEvent): { psgc: string; name: string } | null => {
          const [found] = created.queryRenderedFeatures(event.point, { layers: HITS });
          const psgc: unknown = found?.properties.psgc;
          return typeof psgc === 'string' ? { psgc, name: String(found.properties.name) } : null;
        };
        created.on('error', (event) => {
          if (!ready) setFailed(true);
          else if ((event as { sourceId?: string }).sourceId === 'hazard') setBroken((b) => ({ ...b, hazard: true }));
          else setBroken((b) => ({ ...b, other: true }));
        });
        created.on('load', () => {
          ready = true;
          for (const source of ['units', 'city'])
            created.addLayer({
              id: `${source}-selected`,
              type: 'line',
              source,
              paint: { 'line-color': COLOURS.selected, 'line-width': 3 },
              filter: ['==', ['get', 'psgc'], ''],
            });
          stage.current = createStage(created);
          loadShapes(null)
            .then((shapes) => {
              if (!cancelled) created.getSource<GeoJSONSource>('names')?.setData(labels(shapes));
            })
            .catch(() => setBroken((b) => ({ ...b, other: true })));
          setMode('live');
        });
        created.on('click', (event) => {
          if (!ready) return;
          const points = POINTS.filter((id) => created.getLayer(id));
          const [found] = points.length > 0 ? created.queryRenderedFeatures(event.point, { layers: points }) : [];
          if (found) {
            const { name, kind, osmId } = found.properties;
            const valid = typeof osmId === 'string' && /^(node|way|relation)\/\d+$/.test(osmId);
            setPoint({ name: String(name), kind: String(kind).replaceAll('_', ' '), osmId: valid ? osmId : null });
            return;
          }
          setPoint(null);
          const target = hit(event);
          if (!target) return;
          if (units.some((u) => u.psgc === target.psgc)) go({ place: target.psgc, barangay: null });
          else go({ barangay: target.psgc });
        });
        created.on('mousemove', (event) => {
          if (!ready || !window.matchMedia('(hover: hover)').matches) return;
          const target = hit(event);
          hover(target?.psgc ?? null);
          // setText, never setHTML: names come from the data.
          if (target) popup.setLngLat(event.lngLat).setText(describe.current(target.psgc, target.name)).addTo(created);
        });
        created.on('mouseout', () => {
          if (ready) hover(null);
        });
        created.on('movestart', () => {
          setLoading(true);
          // What the popup named has moved, or is the place before.
          hover(null);
        });
        created.on('idle', () => setLoading(false));
        created.on('webglcontextlost', () => setMode('lost'));
        // Restoring drops feature state, so everything is drawn again.
        created.on('webglcontextrestored', () => {
          setMode('live');
          setEpoch((e) => e + 1);
        });
      } catch {
        setFailed(true);
      }
    };
    void start();
    return () => {
      cancelled = true;
      stage.current?.stop();
      stage.current = null;
      map.current?.remove();
      map.current = null;
    };
  }, [units, holes, tiles, go]);

  // Fly, then draw what is there. A late answer for the place before is dropped.
  useEffect(() => {
    const live = map.current;
    const on = stage.current;
    if (mode !== 'live' || !live || !on) return;
    let stale = false;
    const done = (): void => setDrawn({ key: place ?? 'all' });
    const bounds = boundsOf(units, place);
    fly(live, place === null ? null : bounds, outline);
    // The place before must not stand, huge, during the flight.
    on.draw([], 0);
    const draw = async (): Promise<void> => {
      try {
        const shapes = await loadShapes(place);
        if (stale) return;
        on.draw(shapes, diagonal(bounds));
        on.dim(place);
        if (live.isMoving()) void live.once('moveend', done);
        else done();
      } catch {
        if (!stale) setBroken((b) => ({ ...b, other: true }));
      }
    };
    void draw();
    return () => {
      stale = true;
      live.off('moveend', done);
    };
  }, [mode, place, epoch, units, outline]);

  useEffect(() => {
    if (mode === 'live' && drawn?.key === (place ?? 'all')) stage.current?.raise(values);
  }, [mode, drawn, place, values]);

  const barangay = state?.barangay ?? null;
  useEffect(() => {
    if (mode !== 'live') return;
    stage.current?.select(barangay);
    stage.current?.form(form);
  }, [mode, drawn, barangay, form]);

  useEffect(() => {
    if (mode === 'live' && state && map.current) apply(map.current, state, shown.current);
  }, [mode, state]);

  const toggle = (layer: LayerName, on: boolean): void => {
    if (!state) return;
    const rest = state.layers.filter((l) => l !== layer && !(isHazard(layer) && isHazard(l)));
    go({ layers: LAYERS.filter((l) => (on && l === layer) || rest.includes(l)) });
    setLoading(true);
    if (isHazard(layer)) setBroken((b) => ({ ...b, hazard: false }));
    setPoint(null);
  };

  // Without WebGL, the flat map's links open the panel. Without a script they stay links.
  const open = (event: MouseEvent<HTMLDivElement>): void => {
    const link = (event.target as Element).closest('a[href^="/places/"]');
    const psgc = link?.getAttribute('href')?.split('/')[2];
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!state || !units.some((u) => u.psgc === psgc)) return;
    event.preventDefault();
    go({ place: psgc, barangay: null });
  };

  const live = mode === 'live' && !failed && state !== null;
  const available = LAYERS.filter((l) => !isHazard(l) || tiles.length > 0);
  const name = (layer: LayerName): string => (isHazard(layer) ? en.hazards.layers[layer].name : t.layers[layer]);
  const placeName = units.find((u) => u.psgc === place)?.name ?? a.province;
  const inTown = typeof town === 'object' && town !== null && year !== undefined;
  const onMap = (): string | null => {
    if (!inTown) return null;
    const view = inYear(town, year);
    const { total, buckets } = addUp(view.lines, view.twoTowns, town.barangays);
    if (total.lines === 0) return null;
    if (buckets.one.lines === 0) return a.noneOnMap;
    return metric === 'money'
      ? a.onMap(peso(buckets.one.centavos), peso(total.centavos))
      : a.onMapLines(buckets.one.lines, en.townMoney.count(total.lines));
  };
  const standing = live && !hazard ? onMap() : null;
  const swatch = (colour: string, label: string): ReactElement => (
    <li key={label}>
      <span style={{ background: colour }} />
      {label}
    </li>
  );
  const button = (label: string, path: string, act: (on: MapLibreMap) => void, mirrored = false): ReactElement => (
    <button
      type="button"
      className="atlas-icon"
      aria-label={label}
      title={label}
      onClick={() => map.current && act(map.current)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={path} transform={mirrored ? 'matrix(-1 0 0 1 24 0)' : undefined} />
      </svg>
    </button>
  );

  return (
    <div className="atlas" data-panel={state !== null}>
      <section className="atlas-stage">
        {/* Kept in place while loading: MapLibre needs its size. */}
        {!failed && <section ref={box} className="atlas-map" aria-label={en.map} hidden={mode === 'lost'} />}
        {!live && (
          // The links inside take the keyboard: Enter on one is a click.
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
          <div className="atlas-fallback" onClick={open}>
            {children}
          </div>
        )}
        {live && (
          <div className="atlas-tools">
            <div className="atlas-forms">
              {(['spikes', 'blocks'] as const).map((f) => (
                <button key={f} type="button" aria-pressed={form === f} onClick={() => setForm(f)}>
                  {a[f]}
                </button>
              ))}
            </div>
            {button(a.left, TURN, (on) => on.easeTo({ bearing: on.getBearing() - 30 }))}
            {button(a.right, TURN, (on) => on.easeTo({ bearing: on.getBearing() + 30 }), true)}
            {button(a.tilt, 'M3 15l5-6h8l5 6zM12 2v4', (on) => on.easeTo({ pitch: on.getPitch() > 0 ? 0 : 55 }))}
            {button(a.reset, 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', (on) =>
              fly(on, place === null ? null : boundsOf(units, place), outline),
            )}
          </div>
        )}
        {live && !hazard && (
          <div className="atlas-key">
            {largest > 0 && (
              <>
                <span className="atlas-ramp" aria-hidden="true">
                  {RAMP.map((colour) => (
                    <span key={colour} style={{ background: colour }} />
                  ))}
                </span>
                <p>{a.scale(metric === 'money' ? pesoShort(largest) : en.townMoney.count(largest))}</p>
                <p>{a.flat}</p>
              </>
            )}
            {standing && <p>{standing}</p>}
          </div>
        )}
        {live && point && (
          <section className="atlas-point" aria-label={t.selected}>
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
      </section>
      {state && (
        <div className="atlas-panel">
          <Panel state={state} go={go} units={units} totals={totals} town={town}>
            {live && (
              <details className="atlas-more">
                <summary>{a.more}</summary>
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
                {state.layers.length > 0 && (
                  <>
                    <h3>{t.legend}</h3>
                    {hazard && (
                      <ul>
                        {en.hazards.notes.map((note) => (
                          <li key={note}>{note}</li>
                        ))}
                      </ul>
                    )}
                    {state.layers.map((layer) => (
                      <section key={layer}>
                        <h4>{name(layer)}</h4>
                        <ul className="classes">
                          {isOverlay(layer) && swatch(OVERLAYS[layer].colour, t.layers[layer])}
                          {isHazard(layer) &&
                            en.hazards.layers[layer].classes.map((label, i) => swatch(HAZARD_COLOURS[i], label))}
                        </ul>
                        {isHazard(layer) && <p>{en.hazards.layers[layer].note}</p>}
                        {isOverlay(layer) && (
                          <a href={`/data/public/${OVERLAYS[layer].path}`} download>
                            {t.download(t.layers[layer])}
                          </a>
                        )}
                        {isHazard(layer) && (
                          <Link href="/data/" prefetch={false}>
                            {t.hazardData(name(layer))}
                          </Link>
                        )}
                      </section>
                    ))}
                  </>
                )}
              </details>
            )}
          </Panel>
        </div>
      )}
      <output className="atlas-status">
        {[
          state && a.hover(placeName, `${a.metrics[metric]}, ${year === 'all' ? `${YEARS[0]} to ${YEARS[YEARS.length - 1]}` : year}`),
          live && hazard && en.hazards.showing(en.hazards.layers[hazard].name),
          live && loading && (hazard ? en.hazards.loading : t.loading),
          broken.hazard && hazard && en.hazards.failed,
          broken.other && t.failed,
          mode === 'lost' && en.story.lost,
        ]
          .filter(Boolean)
          .join('. ')}
      </output>
    </div>
  );
}
