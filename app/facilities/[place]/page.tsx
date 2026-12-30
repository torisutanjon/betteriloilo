import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactElement } from 'react';
import { readFacilities } from '../../../lib/facilities.ts';
import type { Facility } from '../../../lib/facilities.ts';
import { readPlaces } from '../../../lib/places.ts';
import type { Places } from '../../../lib/places.ts';
import type { Release } from '../../../lib/schemas.ts';
import { en } from '../../../lib/strings.ts';
import { dataDir } from '../../../pipeline/store.ts';
import { Provenance } from '../../provenance.tsx';
import { FacilityMap } from '../map.tsx';
import { FacilityList } from './list.tsx';

type Props = { params: Promise<{ place: string }> };
type Found = {
  unit: Places['units'][number];
  facilities: Facility[];
  dataset: Release['datasets'][number];
  disclaimer: string | null;
};

export const dynamicParams = false;

// A static export refuses an empty list, so a build without the data gets one placeholder page.
export function generateStaticParams(): { place: string }[] {
  const places = readPlaces(dataDir);
  if (!places || !readFacilities(dataDir)) return [{ place: 'none' }];
  return places.units.map((u) => ({ place: u.properties.psgc }));
}

async function find({ params }: Props): Promise<Found | null> {
  const { place } = await params;
  const data = readFacilities(dataDir);
  const places = readPlaces(dataDir);
  if (!data || !places) return null;
  const unit = places.units.find((u) => u.properties.psgc === place);
  const area = places.areas.find((a) => a.psgc.code === place);
  if (!unit || !area) notFound();
  return {
    unit,
    facilities: data.facilities.filter((f) => f.areaId === area.id),
    dataset: data.dataset,
    disclaimer: places.disclaimer,
  };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await find(props);
  const t = en.facilities;
  return { title: `${found ? t.place(found.unit.properties.name) : t.title} - BetterIloilo` };
}

export default async function FacilitiesPlacePage(props: Props): Promise<ReactElement> {
  const found = await find(props);
  const t = en.facilities;
  if (!found)
    return (
      <main>
        <h1>{t.title}</h1>
        <Provenance places={null} />
      </main>
    );
  const { unit, facilities, dataset, disclaimer } = found;
  const { name, psgc } = unit.properties;
  const rows = facilities
    .toSorted((a, b) => a.name.localeCompare(b.name) || a.kind.localeCompare(b.kind))
    .map((f) => ({
      osmId: f.osmId,
      name: f.name,
      kind: f.kind.replaceAll('_', ' '),
      approximate: f.approximate ?? false,
    }));
  return (
    <main>
      <h1>{t.place(name)}</h1>
      <p>
        <Link href="/facilities/" prefetch={false}>
          {t.back}
        </Link>
        {' | '}
        <Link href={`/places/${psgc}/`} prefetch={false}>
          {t.about(name)}
        </Link>
      </p>
      <ul>
        {t.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <FacilityMap units={[unit]} facilities={facilities} />
      {rows.length > 0 ? <FacilityList rows={rows} /> : <p>{t.none(name)}</p>}
      <Provenance places={{ dataset, disclaimer }} />
    </main>
  );
}
