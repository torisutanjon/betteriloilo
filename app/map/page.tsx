import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { readBudget } from '../../lib/budget.ts';
import { mapPaths, readPlaces, unitShapes } from '../../lib/places.ts';
import { en } from '../../lib/strings.ts';
import { tileNames } from '../../lib/tiles.ts';
import { townTotals } from '../../lib/totals.ts';
import { dataDir, readLive } from '../../pipeline/store.ts';
import { Provenance } from '../provenance.tsx';
import { Explorer } from './explorer.tsx';

export const metadata: Metadata = { title: 'Map - BetterIloilo' };

export default function MapPage(): ReactElement {
  const places = readPlaces(dataDir);
  const map = places && mapPaths(places.units);
  const shapes = places && unitShapes(places.units);
  const tiles = tileNames(readLive(dataDir)?.datasets.find((d) => d.id === 'hazards')?.files ?? []);
  const budget = places && readBudget(dataDir);
  const dataset = budget?.datasets.find((d) => d.id === 'budget-gaa');
  const totals = places && budget && dataset ? townTotals(places, budget.lines) : {};
  return (
    <main>
      <div className="atlas-frame">
        <h1 id="map-heading" className="hidden-text">
          {en.mapHeading}
        </h1>
        {map && shapes && (
          <Explorer units={shapes.units} holes={shapes.holes} totals={totals} tiles={tiles}>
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
        )}
      </div>
      {map && shapes && (
        <>
          <p>
            {en.explorer.notOnMap} <Link href="/budget/" prefetch={false}>{en.explorer.budgetLink}</Link>,{' '}
            <Link href="/agriculture/" prefetch={false}>{en.explorer.irrigationLink}</Link>.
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
      {dataset && <Provenance places={{ dataset, disclaimer: null }} />}
    </main>
  );
}
