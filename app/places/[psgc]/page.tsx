import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactElement } from 'react';
import { isTown, townMoney } from '../../../lib/barangays.ts';
import { readBudget } from '../../../lib/budget.ts';
import { readPlaces } from '../../../lib/places.ts';
import type { Places } from '../../../lib/places.ts';
import type { Area } from '../../../lib/schemas.ts';
import { en } from '../../../lib/strings.ts';
import { dataDir } from '../../../pipeline/store.ts';
import { Provenance } from '../../provenance.tsx';
import { Money } from './money.tsx';

type Props = { params: Promise<{ psgc: string }> };

export const dynamicParams = false;

// A static export refuses an empty list, so a build without a release gets one placeholder page.
export function generateStaticParams(): { psgc: string }[] {
  return readPlaces(dataDir)?.areas.map((a) => ({ psgc: a.psgc.code })) ?? [{ psgc: 'none' }];
}

async function find({ params }: Props): Promise<{ places: Places; area: Area } | null> {
  const { psgc } = await params;
  const places = readPlaces(dataDir);
  if (!places) return null;
  const area = places.areas.find((a) => a.psgc.code === psgc);
  if (!area) notFound();
  return { places, area };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await find(props);
  return { title: `${found?.area.name ?? en.places} - BetterIloilo` };
}

const link = (a: Area): ReactElement => (
  <Link href={`/places/${a.psgc.code}/`} prefetch={false}>
    {a.name}
  </Link>
);

export default async function PlacePage(props: Props): Promise<ReactElement> {
  const found = await find(props);
  if (!found)
    return (
      <main>
        <h1>{en.places}</h1>
        <Provenance places={null} />
      </main>
    );
  const { places, area } = found;
  const parent = places.areas.find((a) => a.id === area.parentId);
  const children = places.areas.filter((a) => a.parentId === area.id).toSorted((a, b) => a.name.localeCompare(b.name));
  const { population } = places;
  const budget = isTown(area) ? readBudget(dataDir) : null;
  const dataset = budget?.datasets.find((d) => d.id === 'budget-gaa');
  const money = budget && dataset ? townMoney(budget.lines, area, places.areas) : null;
  return (
    <main>
      <h1>{area.name}</h1>
      <dl>
        <dt>{en.type}</dt>
        <dd>{en.types[area.type]}</dd>
        <dt>{en.psgc}</dt>
        <dd>{area.psgc.code}</dd>
        {parent && (
          <>
            <dt>{en.partOf}</dt>
            <dd>{link(parent)}</dd>
          </>
        )}
        <dt>{en.population}</dt>
        <dd>{population?.files.length === 0 ? en.notPublished(population.rights.note) : en.unavailable}</dd>
      </dl>
      {isTown(area) && (
        <p>
          <Link className="button-link" href={`/map/?place=${area.psgc.code}`} prefetch={false}>
            {en.townMoney.in3d}
          </Link>
        </p>
      )}
      {money && <Money name={area.name} money={money} byTitle={area.id !== 'iloilo-city'} />}
      {children.length > 0 && (
        <>
          <h2>{en.contains}</h2>
          <ul>
            {children.map((c) => (
              <li key={c.id}>{link(c)}</li>
            ))}
          </ul>
        </>
      )}
      <Provenance places={places} />
      {money && dataset && <Provenance places={{ dataset, disclaimer: null }} />}
    </main>
  );
}
