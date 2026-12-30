'use client';

import Link from 'next/link';
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap, MapOptions } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { labels } from '../lib/shapes.ts';
import { colorOf, DURATION } from '../lib/story.ts';
import type { LayerId, Scene } from '../lib/story.ts';
import { en } from '../lib/strings.ts';
import { useDismiss } from './dismiss.ts';
import { loadMapLibre, shapesIn } from './maplibre.ts';

type View = Pick<Scene, 'id' | 'camera' | 'layers'>;

const STYLE_LAYERS: Record<LayerId, string[]> = {
  grid: ['grid'],
  units: ['units'],
  city: ['city'],
  records: ['records', 'records-city'],
  'unit-lines': ['unit-lines'],
  'city-line': ['city-line'],
  labels: ['labels'],
};

type Counts = Record<string, number> | null;

// Fill layers for record counts; none without counts.
function recordLayers(counts: Counts): Extract<MapOptions['style'], object>['layers'] {
  const pairs = Object.entries(counts ?? {}).flatMap(([psgc, n]) => [psgc, colorOf(n)]);
  if (pairs.length === 0) return [];
  const color = ['match', ['get', 'psgc'], ...pairs, colorOf(0)] as unknown as ExpressionSpecification;
  return [
    { id: 'records', type: 'fill', source: 'units', paint: { 'fill-color': color } },
    { id: 'records-city', type: 'fill', source: 'city', paint: { 'fill-color': color } },
  ];
}

export function style(counts: Counts): MapOptions['style'] {
  const steps = (from: number, to: number): number[] =>
    Array.from({ length: (to - from) / 15 + 1 }, (_, i) => from + i * 15);
  const lines = [
    ...steps(-180, 165).map((lon) => steps(-75, 75).map((lat) => [lon, lat])),
    ...steps(-75, 75).map((lat) => steps(-180, 180).map((lon) => [lon, lat])),
  ];
  return {
    version: 8,
    projection: { type: 'globe' },
    sources: {
      units: { type: 'geojson', data: '/data/public/boundaries/municipalities.geojson' },
      city: { type: 'geojson', data: '/data/public/boundaries/iloilo-city.geojson' },
      // Filled from labels() once the shapes arrive.
      names: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      grid: { type: 'geojson', data: { type: 'MultiLineString', coordinates: lines } },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#08286e' } },
      { id: 'grid', type: 'line', source: 'grid', paint: { 'line-color': '#1b47a0', 'line-width': 0.5 } },
      { id: 'units', type: 'fill', source: 'units', paint: { 'fill-color': '#123a86' } },
      { id: 'city', type: 'fill', source: 'city', paint: { 'fill-color': '#1b47a0' } },
      ...recordLayers(counts),
      { id: 'unit-lines', type: 'line', source: 'units', paint: { 'line-color': '#8a95aa', 'line-width': 1 } },
      {
        id: 'city-line',
        type: 'line',
        source: 'city',
        paint: { 'line-color': '#66a3f3', 'line-width': 2, 'line-dasharray': [2, 1.5] },
      },
      {
        id: 'labels',
        type: 'symbol',
        source: 'names',
        layout: { 'text-field': ['get', 'name'], 'text-size': 12 },
        paint: { 'text-color': '#f4f7fc', 'text-halo-color': '#08286e', 'text-halo-width': 1.5 },
      },
    ],
  };
}

function show(map: MapLibreMap, view: View, animate: boolean): void {
  for (const [layer, ids] of Object.entries(STYLE_LAYERS)) {
    const visibility = view.layers.includes(layer as LayerId) ? 'visible' : 'none';
    for (const id of ids) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visibility);
  }
  const { bounds, zoomBy, pitch, bearing } = view.camera;
  const { clientWidth, clientHeight } = map.getContainer();
  // The card is at most 22rem wide on the left, or covers the lower half of a narrow screen.
  const padding =
    clientWidth >= 700
      ? { top: 64, right: 24, bottom: 24, left: 448 }
      : { top: 96, right: 16, bottom: clientHeight / 2, left: 16 };
  const camera = map.cameraForBounds(bounds, { bearing, padding });
  if (!camera) return;
  const target = { ...camera, zoom: (camera.zoom ?? 0) + zoomBy, pitch, bearing };
  if (animate) map.flyTo({ ...target, duration: DURATION });
  else map.jumpTo(target);
}

export function linkTowns(map: Pick<MapLibreMap, 'on' | 'getCanvas'>, go: (href: string) => void): void {
  for (const layer of ['units', 'city']) {
    map.on('click', layer, (e) => {
      const psgc = e.features?.[0]?.properties.psgc;
      if (psgc) go(`/map/?place=${psgc}`);
    });
    map.on('mouseenter', layer, () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', layer, () => {
      map.getCanvas().style.cursor = '';
    });
  }
}

export function StoryMap({
  scenes,
  counts,
  children,
}: {
  scenes: View[];
  counts: Counts;
  children: ReactNode;
}): ReactElement {
  const [mode, setMode] = useState<'static' | 'live' | 'lost'>('static');
  const [paused, setPaused] = useState(false);
  const [current, setCurrent] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  useDismiss(bar);

  useEffect(() => {
    let cancelled = false;
    let failed = false;
    const start = async (): Promise<void> => {
      // Any failure leaves the flat map in place.
      try {
        const maplibre = await loadMapLibre();
        if (cancelled || !box.current) return;
        const created = new maplibre.Map({
          container: box.current,
          style: style(counts),
          cooperativeGestures: true,
          attributionControl: false,
        });
        map.current = created;
        linkTowns(created, (href) => window.location.assign(href));
        created.on('error', () => {
          failed = true;
          setMode('static');
        });
        created.on('load', () => {
          Promise.all(['municipalities', 'iloilo-city'].map(shapesIn))
            .then((shapes) => {
              if (!cancelled) created.getSource<GeoJSONSource>('names')?.setData(labels(shapes.flat()));
            })
            .catch(() => {
              failed = true;
              setMode('static');
            });
          if (!failed) setMode('live');
        });
        created.on('webglcontextlost', () => setMode('lost'));
        created.on('webglcontextrestored', () => {
          if (!failed) setMode('live');
        });
        created.on('movestart', (event) => {
          if (event.originalEvent) setPaused(true);
        });
      } catch {
        setMode('static');
      }
    };
    void start();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, [counts]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) setCurrent(scenes.findIndex((s) => s.id === entry.target.id));
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    for (const { id } of scenes) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [scenes]);

  useEffect(() => {
    if (mode === 'live' && !paused && map.current) show(map.current, scenes[current], true);
  }, [mode, paused, current, scenes]);

  useEffect(() => {
    const live = map.current;
    if (mode !== 'live' || paused || !live) return;
    const refit = (): void => show(live, scenes[current], false);
    live.on('resize', refit);
    return () => {
      live.off('resize', refit);
    };
  }, [mode, paused, current, scenes]);

  // With motion paused the camera still follows a chapter the reader picks.
  const jump = (scene: View): void => {
    if (mode === 'live' && paused && map.current) show(map.current, scene, false);
  };
  const step = (by: -1 | 1, label: string): ReactElement => {
    const target = scenes[current + by];
    const scene = target ?? scenes[current];
    return (
      <a href={`#${scene.id}`} style={target ? undefined : { visibility: 'hidden' }} onClick={() => jump(scene)}>
        {label}
      </a>
    );
  };

  return (
    <>
      <div className="controls" ref={bar}>
        <Link href="/map/" prefetch={false}>
          {en.story.skip}
        </Link>
        {/* Hidden, not removed, so the story does not shift when the map goes live. */}
        <button
          type="button"
          style={{ visibility: mode === 'live' ? 'visible' : 'hidden' }}
          onClick={() => {
            if (!paused) map.current?.stop();
            setPaused(!paused);
          }}
        >
          {paused ? en.story.resume : en.story.pause}
        </button>
        <nav aria-label={en.story.chapters}>
          {step(-1, en.story.previous)}
          <details>
            <summary>{en.story.position(en.story.scenes[scenes[current].id].title, current + 1, scenes.length)}</summary>
            <ul>
              {scenes.map((scene, i) => (
                <li key={scene.id}>
                  <a
                    href={`#${scene.id}`}
                    aria-current={i === current ? 'true' : undefined}
                    onClick={(event) => {
                      event.currentTarget.closest('details')?.removeAttribute('open');
                      jump(scene);
                    }}
                  >
                    {en.story.scenes[scene.id].title}
                  </a>
                </li>
              ))}
            </ul>
          </details>
          {step(1, en.story.next)}
        </nav>
        <output>{mode === 'lost' ? en.story.lost : ''}</output>
      </div>
      <div className="stage" data-live={mode === 'live'}>
        {children}
        <div ref={box} />
      </div>
    </>
  );
}
