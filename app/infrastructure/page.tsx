import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { readInfrastructure } from '../../lib/infrastructure.ts';
import { mapPaths } from '../../lib/places.ts';
import { CLASSES, colorOf } from '../../lib/story.ts';
import { en } from '../../lib/strings.ts';
import { dataDir } from '../../pipeline/store.ts';
import { Bars } from '../bars.tsx';
import type { Bar } from '../bars.tsx';
import { Provenance } from '../provenance.tsx';

export const metadata: Metadata = { title: 'Infrastructure - BetterIloilo' };

export default function InfrastructurePage(): ReactElement {
  const data = readInfrastructure(dataDir);
  if (!data)
    return (
      <main>
        <h1>{en.infrastructure.title}</h1>
        <Provenance places={null} />
      </main>
    );
  const { projects, places, datasets } = data;
  const map = mapPaths(places.units);
  const count = (psgc: string): number => {
    const id = places.areas.find((a) => a.psgc.code === psgc)?.id;
    return projects.filter((p) => id !== undefined && p.placeIds.includes(id)).length;
  };
  const bar = (psgc: string, label: string, records: number): Bar => ({
    label,
    value: records,
    text: en.infrastructure.records(records),
    href: `/infrastructure/${psgc}/`,
    colour: colorOf(records),
  });
  const entries = [
    ...map.paths
      .map((p) => bar(p.psgc, p.name, count(p.psgc)))
      .toSorted((a, b) => b.value - a.value || a.label.localeCompare(b.label)),
    bar('not-placed', en.infrastructure.notPlaced, projects.filter((p) => p.placeIds.length === 0).length),
  ];
  return (
    <main>
      <h1 id="map-heading">{en.infrastructure.title}</h1>
      <ul>
        {en.infrastructure.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <p>{en.legend}</p>
      <svg className="map" viewBox={map.viewBox} aria-labelledby="map-heading">
        {map.paths.map((p) => (
          <a key={p.psgc} href={`/infrastructure/${p.psgc}/`}>
            <title>{p.name}</title>
            <path
              d={p.d}
              className={p.type === 'highly_urbanized_city' ? 'city' : undefined}
              style={{ fill: colorOf(count(p.psgc)) }}
            />
          </a>
        ))}
      </svg>
      <p>{en.infrastructure.classes}</p>
      <ul className="classes">
        {CLASSES.map((c) => (
          <li key={c.label}>
            <span style={{ background: c.color }} />
            {c.label}
          </li>
        ))}
      </ul>
      <h2>{en.infrastructure.list}</h2>
      <Bars caption={en.infrastructure.chart} rows={entries} />
      <Provenance places={places} />
      {datasets.map((dataset) => (
        <Provenance key={dataset.id} places={{ dataset, disclaimer: null }} />
      ))}
    </main>
  );
}
