import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { readFacilities } from '../../lib/facilities.ts';
import { readPlaces } from '../../lib/places.ts';
import { en } from '../../lib/strings.ts';
import { dataDir } from '../../pipeline/store.ts';
import { Bars } from '../bars.tsx';
import { Provenance } from '../provenance.tsx';
import { FacilityMap } from './map.tsx';

export const metadata: Metadata = { title: 'Facilities - BetterIloilo' };

export default function FacilitiesPage(): ReactElement {
  const data = readFacilities(dataDir);
  const places = readPlaces(dataDir);
  const t = en.facilities;
  if (!data || !places)
    return (
      <main>
        <h1>{t.title}</h1>
        <Provenance places={null} />
      </main>
    );

  const towns = places.units
    .map(({ properties: { psgc, name } }) => {
      const id = places.areas.find((a) => a.psgc.code === psgc)?.id;
      const count = data.facilities.filter((f) => f.areaId === id).length;
      return { href: `/facilities/${psgc}/`, label: name, value: count, text: t.count(count) };
    })
    .toSorted((a, b) => b.value - a.value || a.label.localeCompare(b.label));

  return (
    <main>
      <h1>{t.title}</h1>
      <ul>
        {t.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <FacilityMap units={places.units} facilities={data.facilities} />
      <Bars caption={t.chart} rows={towns} />
      <Provenance places={{ dataset: data.dataset, disclaimer: places.disclaimer }} />
    </main>
  );
}
