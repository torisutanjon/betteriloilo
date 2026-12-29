'use client';

import type { GeoJSONSource, Map as MapLibreMap, MapOptions } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { HAZARD_COLOURS } from '../../lib/format.ts';
import { labels } from '../../lib/shapes.ts';
import { en } from '../../lib/strings.ts';
import { loadMapLibre, shapesIn } from '../maplibre.ts';

export type HazardId = keyof typeof en.hazards.layers;
type Bounds = [number, number, number, number];
type Props = { units: { name: string; bounds: Bounds }[]; holes: [number, number][][]; tiles: string[] };

// Layer name inside the tiles and the property holding the level.
const TILES: Record<HazardId, { layer: string; property: string }> = {
  'flood-100yr': { layer: 'flood_100yr', property: 'Var' },
  landslide: { layer: 'landslide', property: 'HAZ' },
  'storm-surge-ssa4': { layer: 'storm_surge_ssa4', property: 'HAZ' },
};
// The pinned zoom 10 tiles: x 858-862, y 478-482.
const TILE_BOUNDS: Bounds = [121.64, 10.15, 123.39, 11.86];
const WORLD: [number, number][] = [
  [-180, -85],
  [180, -85],
  [180, 85],
  [-180, 85],
  [-180, -85],
];

export function style(holes: Props['holes']): MapOptions['style'] {
  return {
    version: 8,
    sources: {
      units: { type: 'geojson', data: '/data/public/boundaries/municipalities.geojson' },
      city: { type: 'geojson', data: '/data/public/boundaries/iloilo-city.geojson' },
      // Filled from labels() once the shapes arrive.
      names: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      // Everything outside Iloilo, so that neighbouring provinces in the same tiles are not shown.
      mask: {
        type: 'geojson',
        data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [WORLD, ...holes] } },
      },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#f4efe4' } },
      { id: 'mask', type: 'fill', source: 'mask', paint: { 'fill-color': '#dbe7f3' } },
      { id: 'unit-lines', type: 'line', source: 'units', paint: { 'line-color': '#33475b', 'line-width': 1 } },
      { id: 'city-line', type: 'line', source: 'city', paint: { 'line-color': '#33475b', 'line-width': 2 } },
      {
        id: 'units-labels',
        type: 'symbol',
        source: 'names',
        layout: { 'text-field': ['get', 'name'], 'text-size': 12 },
        paint: { 'text-color': '#1a1a1a', 'text-halo-color': '#fff', 'text-halo-width': 1.5 },
      },
    ],
  };
}

// MapLibre reports nothing for a 404 tile, so tiles are fetched here and a listed one that fails is an error.
export function checkTiles(maplibre: typeof import('maplibre-gl'), names: string[]): void {
  maplibre.addProtocol('hazard', async ({ url }, { signal }) => {
    const address = url.slice('hazard://'.length);
    const response = await fetch(address, { signal });
    if (response.ok) return { data: await response.arrayBuffer() };
    const name = address.slice(address.lastIndexOf('/') + 1, -'.pbf'.length);
    if (response.status !== 404 || names.includes(name)) throw new Error(`hazard tile did not load: ${name}`);
    // Not in the release: the source has no data there.
    return { data: new ArrayBuffer(0) };
  });
}

// Replaces or removes the hazard on the map; MapLibre then asks only for the tiles in view.
export function showHazard(map: MapLibreMap, id: HazardId | null): void {
  if (map.getLayer('hazard')) map.removeLayer('hazard');
  if (map.getSource('hazard')) map.removeSource('hazard');
  if (!id) return;
  const { layer, property } = TILES[id];
  map.addSource('hazard', {
    type: 'vector',
    tiles: [`hazard://${window.location.origin}/data/public/hazards/${id}-{z}-{x}-{y}.pbf`],
    minzoom: 10,
    maxzoom: 10,
    bounds: TILE_BOUNDS,
  });
  const [low, medium, high] = HAZARD_COLOURS;
  map.addLayer(
    {
      id: 'hazard',
      type: 'fill',
      source: 'hazard',
      'source-layer': layer,
      paint: {
        'fill-color': ['match', ['get', property], 1, low, 2, medium, 3, high, 'transparent'],
        'fill-opacity': 0.7,
      },
    },
    'mask',
  );
}

type Status = { lost: boolean; hazard: HazardId | null; loading: boolean; incomplete: boolean };

export function statusOf({ lost, hazard, loading, incomplete }: Status): string {
  const t = en.hazards;
  if (lost) return t.lost;
  return [hazard && t.showing(t.layers[hazard].name), loading && t.loading, incomplete && t.failed]
    .filter(Boolean)
    .join('. ');
}

export function HazardMap({ units, holes, tiles }: Props): ReactElement {
  const [mode, setMode] = useState<'static' | 'live' | 'lost'>('static');
  const [failed, setFailed] = useState(false);
  const [hazard, setHazard] = useState<HazardId | null>(null);
  const [loading, setLoading] = useState(false);
  const [incomplete, setIncomplete] = useState(false);
  const box = useRef<HTMLElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const t = en.hazards;

  useEffect(() => {
    let cancelled = false;
    let loaded = false;
    const start = async (): Promise<void> => {
      // Any failure before the first load leaves the text in place of the map.
      try {
        const maplibre = await loadMapLibre();
        if (cancelled || !box.current) return;
        checkTiles(maplibre, tiles);
        const created = new maplibre.Map({
          container: box.current,
          style: style(holes),
          center: [122.6, 11],
          zoom: 10,
          minZoom: 10,
          maxBounds: [
            [121.9, 10.35],
            [123.5, 11.75],
          ],
          dragRotate: false,
          pitchWithRotate: false,
          cooperativeGestures: true,
          attributionControl: false,
        });
        created.touchZoomRotate.disableRotation();
        map.current = created;
        created.on('error', () => {
          if (loaded) setIncomplete(true);
          else setFailed(true);
        });
        created.on('load', () => {
          loaded = true;
          setMode('live');
          Promise.all(['municipalities', 'iloilo-city'].map(shapesIn))
            .then((shapes) => {
              if (!cancelled) created.getSource<GeoJSONSource>('names')?.setData(labels(shapes.flat()));
            })
            .catch(() => {
              if (!cancelled) setIncomplete(true);
            });
        });
        created.on('movestart', () => {
          if (created.getSource('hazard')) setLoading(true);
        });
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
  }, [holes, tiles]);

  const choose = (id: HazardId): void => {
    if (!map.current || id === hazard) return;
    setHazard(id);
    setLoading(true);
    setIncomplete(false);
    showHazard(map.current, id);
  };
  const live = mode === 'live' && !failed;

  return (
    <>
      {!live && <p>{t.fallback}</p>}
      {live && (
        <>
          <h2>{t.choose}</h2>
          <ul className="hazard-buttons">
            {(Object.keys(TILES) as HazardId[]).map((id) => (
              <li key={id}>
                <button type="button" aria-pressed={id === hazard} onClick={() => choose(id)}>
                  {t.layers[id].name}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <output>{statusOf({ lost: mode === 'lost', hazard, loading, incomplete })}</output>
      {/* Kept in place while loading: MapLibre needs its size. */}
      {!failed && <section ref={box} className="hazard-map" aria-label={t.map} />}
      {live && (
        <>
          <h2>{t.jump}</h2>
          <ul className="hazard-buttons">
            {units.map(({ name, bounds }) => (
              <li key={name}>
                <button type="button" onClick={() => map.current?.fitBounds(bounds, { padding: 16, animate: false })}>
                  {name}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
