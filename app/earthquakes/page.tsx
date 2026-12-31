import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { mapPaths, readPlaces } from '../../lib/places.ts';
import { day } from '../../lib/format.ts';
import { REGION } from '../../lib/region.ts';
import { centre, toShapes } from '../../lib/shapes.ts';
import { en } from '../../lib/strings.ts';
import { dataDir } from '../../pipeline/store.ts';
import { Bars } from '../bars.tsx';
import { Provenance } from '../provenance.tsx';
import { Quakes } from './quakes.tsx';
import { readQuakes } from './read.ts';

export const metadata: Metadata = { title: 'Earthquake history - BetterIloilo' };

export default function EarthquakesPage(): ReactElement {
  const data = readQuakes(dataDir);
  const places = readPlaces(dataDir);
  const t = en.earthquakes;
  if (!data || !places)
    return (
      <main>
        <h1>{t.title}</h1>
        <Provenance places={null} />
      </main>
    );

  const map = mapPaths(places.units);
  const corner = (lon: number, lat: number): number[] => map.point([lon, lat]).split(' ').map(Number);
  const [x0, y0] = corner(REGION.west, REGION.north);
  const [x1, y1] = corner(REGION.east, REGION.south);
  const at = new Map(toShapes(places.units).map((s) => [s.psgc, centre(s.polygons)]));
  const towns = map.paths
    .map(({ psgc, name, d }) => ({ psgc, name, d, at: at.get(psgc)! }))
    .toSorted((a, b) => a.name.localeCompare(b.name));

  const decades = new Map<number, number>();
  for (const e of data.events) {
    const decade = Math.floor(Number(day(e.time).slice(0, 4)) / 10) * 10;
    decades.set(decade, (decades.get(decade) ?? 0) + 1);
  }
  const counts = [...decades].map(([decade, n]) => ({ label: t.decade(decade), value: n, text: t.count(n) }));

  return (
    <main>
      <h1>{t.title}</h1>
      <ul>
        {t.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <Quakes events={data.events} towns={towns} frame={{ x0, y0, x1, y1 }} />
      <Bars caption={t.chart} rows={counts} limit={counts.length} />
      <Provenance places={{ dataset: data.dataset, disclaimer: places.disclaimer }} />
    </main>
  );
}
