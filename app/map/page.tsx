import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { enactedCounts, readInfrastructure } from '../../lib/infrastructure.ts';
import { mapPaths, readPlaces, unitShapes } from '../../lib/places.ts';
import { en } from '../../lib/strings.ts';
import { tileNames } from '../../lib/tiles.ts';
import { dataDir, readLive } from '../../pipeline/store.ts';
import { Provenance } from '../provenance.tsx';
import { Explorer } from './explorer.tsx';

export const metadata: Metadata = { title: 'Map - BetterIloilo' };

export default function MapPage(): ReactElement {
  const places = readPlaces(dataDir);
  const map = places && mapPaths(places.units);
  const shapes = places && unitShapes(places.units);
  const tiles = tileNames(readLive(dataDir)?.datasets.find((d) => d.id === 'hazards')?.files ?? []);
  const infrastructure = readInfrastructure(dataDir);
  // Enacted record counts by place, for all years and for each year.
  const counts: Record<string, Record<string, number>> = {};
  if (infrastructure) {
    const { projects, places: at } = infrastructure;
    counts.all = enactedCounts(projects, at.areas).byPlace;
    const years = projects.filter((p) => p.lines[0].amounts.some((a) => a.stage === 'gaa')).flatMap((p) => p.lines);
    for (const year of new Set(years.map((l) => l.year)))
      counts[year] = enactedCounts(
        projects.filter((p) => p.lines.some((l) => l.year === year)),
        at.areas,
      ).byPlace;
  }
  return (
    <main>
      <h1 id="map-heading">{en.map}</h1>
      {map && shapes && (
        <>
          <Explorer units={shapes.units} holes={shapes.holes} counts={counts} tiles={tiles}>
            <p>{en.legend}</p>
            <svg className="map" viewBox={map.viewBox} aria-labelledby="map-heading">
              {map.paths.map((p) => (
                <a key={p.psgc} href={`/places/${p.psgc}/`}>
                  <title>{p.name}</title>
                  <path d={p.d} className={p.type === 'highly_urbanized_city' ? 'city' : undefined} />
                </a>
              ))}
            </svg>
          </Explorer>
          <p>
            {en.explorer.notOnMap} <Link href="/budget/">{en.explorer.budgetLink}</Link>,{' '}
            <Link href="/agriculture/">{en.explorer.irrigationLink}</Link>.
          </p>
          <p>
            <a href="https://www.openstreetmap.org/copyright">{en.culture.attribution}</a> {en.culture.licence}
          </p>
          <p>
            {en.hazards.attribution} <a href="https://opendatacommons.org/licenses/odbl/1-0/">{en.hazards.licence}</a>
          </p>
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
