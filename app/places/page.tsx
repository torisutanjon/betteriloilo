import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { readPlaces } from '../../lib/places.ts';
import type { Area } from '../../lib/schemas.ts';
import { en } from '../../lib/strings.ts';
import { dataDir } from '../../pipeline/store.ts';
import { Provenance } from '../provenance.tsx';
import { Search } from './search.tsx';

export const metadata: Metadata = { title: 'Places - BetterIloilo' };

function List({ areas }: { areas: Area[] }): ReactElement {
  return (
    <ul className="columns">
      {areas
        .toSorted((a, b) => a.name.localeCompare(b.name))
        .map((a) => (
          <li key={a.id}>
            <Link href={`/places/${a.psgc.code}/`} prefetch={false}>
              {a.name}
            </Link>
          </li>
        ))}
    </ul>
  );
}

export default function PlacesPage(): ReactElement {
  const places = readPlaces(dataDir);
  const areas = places?.areas ?? [];
  const names = new Map(areas.map((a) => [a.id, a.name]));
  return (
    <main>
      <h1>{en.places}</h1>
      {places && (
        <>
          <Search
            areas={areas.map((a) => ({
              psgc: a.psgc.code,
              name: a.name,
              detail: [en.types[a.type], a.parentId && names.get(a.parentId)].filter(Boolean).join(', '),
            }))}
          />
          <h2>{en.province}</h2>
          <List areas={areas.filter((a) => a.type === 'municipality' || a.type === 'component_city')} />
          <h2>{en.city}</h2>
          <List areas={areas.filter((a) => a.type === 'highly_urbanized_city')} />
        </>
      )}
      <Provenance places={places} />
    </main>
  );
}
