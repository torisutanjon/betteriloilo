import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { isTown, townFile } from '../../lib/barangays.ts';
import type { Sum } from '../../lib/barangays.ts';
import { readBudget } from '../../lib/budget.ts';
import { mapPaths, readPlaces, unitShapes } from '../../lib/places.ts';
import { en } from '../../lib/strings.ts';
import { tileNames } from '../../lib/tiles.ts';
import { addUp, inYear, YEARS } from '../../lib/town.ts';
import { dataDir, readLive } from '../../pipeline/store.ts';
import { Provenance } from '../provenance.tsx';
import { Explorer } from './explorer.tsx';

// Downloaded at build and served by us. Only here: tests cannot load it.
const archivo = Archivo({ subsets: ['latin', 'latin-ext'], variable: '--display' });

export const metadata: Metadata = { title: 'Map - BetterIloilo' };

export default function MapPage(): ReactElement {
  const places = readPlaces(dataDir);
  const map = places && mapPaths(places.units);
  const shapes = places && unitShapes(places.units);
  const tiles = tileNames(readLive(dataDir)?.datasets.find((d) => d.id === 'hazards')?.files ?? []);
  const budget = places && readBudget(dataDir);
  const dataset = budget?.datasets.find((d) => d.id === 'budget-gaa');
  // Each town's own total, for all years and for each year. Never added across towns.
  const totals: Record<string, Record<string, Sum>> = {};
  if (places && budget && dataset)
    for (const town of places.areas.filter(isTown)) {
      const file = townFile(budget.lines, town, places.areas, '');
      totals[file.psgc] = Object.fromEntries(
        ['all', ...YEARS].map((year) => {
          const view = inYear(file, year);
          return [year, addUp(view.lines, view.twoTowns, file.barangays).total];
        }),
      );
    }
  return (
    <main className={archivo.variable}>
      <div className="atlas-frame">
        <h1 id="map-heading">{en.map}</h1>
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
      {dataset && <Provenance places={{ dataset, disclaimer: null }} />}
    </main>
  );
}
