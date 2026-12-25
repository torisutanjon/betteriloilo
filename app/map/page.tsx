import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { mapPaths, readPlaces } from '../../lib/places.ts';
import { en } from '../../lib/strings.ts';
import { dataDir } from '../../pipeline/store.ts';
import { Provenance } from '../provenance.tsx';

export const metadata: Metadata = { title: 'Map - BetterIloilo' };

export default function MapPage(): ReactElement {
  const places = readPlaces(dataDir);
  const map = places && mapPaths(places.units);
  return (
    <main>
      <h1 id="map-heading">{en.map}</h1>
      {map && (
        <>
          <p>{en.legend}</p>
          <svg className="map" viewBox={map.viewBox} aria-labelledby="map-heading">
            {map.paths.map((p) => (
              <a key={p.psgc} href={`/places/${p.psgc}/`}>
                <title>{p.name}</title>
                <path d={p.d} className={p.type === 'highly_urbanized_city' ? 'city' : undefined} />
              </a>
            ))}
          </svg>
          <h2>{en.mapList}</h2>
          <ul>
            {map.paths
              .toSorted((a, b) => a.name.localeCompare(b.name))
              .map((p) => (
                <li key={p.psgc}>
                  <Link href={`/places/${p.psgc}/`} prefetch={false}>
                    {p.name}
                  </Link>
                </li>
              ))}
          </ul>
        </>
      )}
      <Provenance places={places} />
    </main>
  );
}
