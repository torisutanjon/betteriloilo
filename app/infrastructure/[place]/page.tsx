import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactElement } from 'react';
import { peso } from '../../../lib/format.ts';
import { readInfrastructure } from '../../../lib/infrastructure.ts';
import type { Project } from '../../../lib/infrastructure.ts';
import { Stage } from '../../../lib/schemas.ts';
import type { Area, BudgetLine, Release } from '../../../lib/schemas.ts';
import { en } from '../../../lib/strings.ts';
import { dataDir } from '../../../pipeline/store.ts';
import { Provenance } from '../../provenance.tsx';
import { Projects } from './filter.tsx';
import type { Cost, Row } from './filter.tsx';

type Props = { params: Promise<{ place: string }> };
type Found = { name: string; projects: Project[]; areas: Area[]; datasets: Release['datasets'] };

export const dynamicParams = false;

// A static export refuses an empty list, so a build without a release gets one placeholder page.
export function generateStaticParams(): { place: string }[] {
  const data = readInfrastructure(dataDir);
  if (!data) return [{ place: 'none' }];
  return [...data.places.units.map((u) => ({ place: u.properties.psgc })), { place: 'not-placed' }];
}

async function find({ params }: Props): Promise<Found | null> {
  const { place } = await params;
  const data = readInfrastructure(dataDir);
  if (!data) return null;
  const { projects, datasets, places } = data;
  const { areas } = places;
  if (place === 'not-placed')
    return { name: en.infrastructure.notPlaced, projects: projects.filter((p) => p.placeIds.length === 0), areas, datasets };
  const area = areas.find((a) => a.psgc.code === place);
  if (!area) notFound();
  return { name: area.name, projects: projects.filter((p) => p.placeIds.includes(area.id)), areas, datasets };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await find(props);
  return { title: `${found ? en.infrastructure.place(found.name) : en.infrastructure.title} - BetterIloilo` };
}

// An unknown area is an error: it must never be shown as one of the two.
function areaName({ areaId }: Project): string {
  if (areaId === null) return en.budget.areas.none;
  if (areaId === 'iloilo-province' || areaId === 'iloilo-city') return en.budget.areas[areaId];
  throw new Error(`unexpected budget area: ${areaId}`);
}

function costs(line: BudgetLine): Cost[] {
  return Stage.options.flatMap((stage) => {
    const amount = line.amounts.find((a) => a.stage === stage);
    if (!amount) return [];
    const label = en.infrastructure.cost(line.year, en.budget.stages[stage]);
    const cost = { label, url: null, merged: line.mergedLines };
    if (amount.measure.state === 'not_applicable') return [{ ...cost, text: en.budget.absent }];
    if (amount.measure.state !== 'reported') return [{ ...cost, text: en.unavailable }];
    // GAA lines have no page citation: they link to the API record.
    return [{ ...cost, text: peso(amount.measure.value), url: amount.url ?? (stage === 'gaa' ? line.url : null) }];
  });
}

export default async function InfrastructurePlacePage(props: Props): Promise<ReactElement> {
  const found = await find(props);
  if (!found)
    return (
      <main>
        <h1>{en.infrastructure.title}</h1>
        <Provenance places={null} />
      </main>
    );
  const { name, projects, areas, datasets } = found;
  const rows: Row[] = projects.map((p) => ({
    id: p.id,
    title: p.title,
    agency: p.agency,
    area: areaName(p),
    places: p.placeIds.map((id) => {
      const area = areas.find((a) => a.id === id);
      if (!area) throw new Error(`unknown place: ${id}`);
      return { name: area.name, href: `/infrastructure/${area.psgc.code}/` };
    }),
    costs: p.lines.flatMap(costs),
  }));
  return (
    <main>
      <h1>{en.infrastructure.place(name)}</h1>
      <ul>
        {en.infrastructure.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <Projects rows={rows} />
      {datasets.map((dataset) => (
        <Provenance key={dataset.id} places={{ dataset, disclaimer: null }} />
      ))}
    </main>
  );
}
