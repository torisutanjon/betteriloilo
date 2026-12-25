import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { readInfrastructure } from '../../lib/infrastructure.ts';
import { mapPaths } from '../../lib/places.ts';
import { en } from '../../lib/strings.ts';
import { dataDir } from '../../pipeline/store.ts';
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
  const entries = [
    ...map.paths.toSorted((a, b) => a.name.localeCompare(b.name)).map((p) => ({ ...p, records: count(p.psgc) })),
    { psgc: 'not-placed', name: en.infrastructure.notPlaced, records: projects.filter((p) => p.placeIds.length === 0).length },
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
            <path d={p.d} className={p.type === 'highly_urbanized_city' ? 'city' : undefined} />
          </a>
        ))}
      </svg>
      <h2>{en.infrastructure.list}</h2>
      <ul>
        {entries.map((e) => (
          <li key={e.psgc}>
            <Link href={`/infrastructure/${e.psgc}/`} prefetch={false}>
              {e.name}
            </Link>
            : {en.infrastructure.records(e.records)}
          </li>
        ))}
      </ul>
      <Provenance places={places} />
      {datasets.map((dataset) => (
        <Provenance key={dataset.id} places={{ dataset, disclaimer: null }} />
      ))}
    </main>
  );
}
