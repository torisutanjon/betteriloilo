import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactElement } from 'react';
import { readBudget } from '../../../lib/budget.ts';
import { peso } from '../../../lib/format.ts';
import { Stage } from '../../../lib/schemas.ts';
import type { BudgetLine, Release } from '../../../lib/schemas.ts';
import { en } from '../../../lib/strings.ts';
import { dataDir } from '../../../pipeline/store.ts';
import { Bars } from '../../bars.tsx';
import type { Bar } from '../../bars.tsx';
import { Provenance } from '../../provenance.tsx';
import { Lines } from './filter.tsx';
import type { AreaKey, Cell, Row } from './filter.tsx';

type Props = { params: Promise<{ year: string }> };
type Year = { year: string; lines: BudgetLine[]; stages: Stage[]; dataset: Release['datasets'][number] };

export const dynamicParams = false;

// A static export refuses an empty list, so a build without a release gets one placeholder page.
export function generateStaticParams(): { year: string }[] {
  const years = [...new Set(readBudget(dataDir)?.lines.map((l) => l.year))];
  return years.length > 0 ? years.map((year) => ({ year })) : [{ year: 'none' }];
}

async function find({ params }: Props): Promise<Year | null> {
  const { year } = await params;
  const budget = readBudget(dataDir);
  if (!budget) return null;
  const lines = budget.lines.filter((l) => l.year === year);
  if (lines.length === 0) notFound();
  const found = new Set(lines.flatMap((l) => l.amounts.map((a) => a.stage)));
  const id = found.has('gaa') ? 'budget-gaa' : 'budget-2027-proposed';
  const dataset = budget.datasets.find((d) => d.id === id);
  if (!dataset) throw new Error(`no dataset ${id} for ${year}`);
  return { year, lines, stages: Stage.options.filter((s) => found.has(s)), dataset };
}

const heading = ({ year, stages }: Year): string =>
  en.budget.yearStage(year, stages.includes('gaa') ? en.budget.stages.gaa : en.budget.proposed);

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await find(props);
  return { title: `${found ? en.budget.year(found.year) : en.budget.title} - BetterIloilo` };
}

// An unknown area is an error: it must never be shown as one of the two.
function areaKey({ areaId }: BudgetLine): AreaKey {
  if (areaId === null) return 'none';
  if (areaId === 'iloilo-province' || areaId === 'iloilo-city') return areaId;
  throw new Error(`unexpected budget area: ${areaId}`);
}

function cell(line: BudgetLine, stage: Stage): Cell {
  const amount = line.amounts.find((a) => a.stage === stage);
  if (!amount || amount.measure.state === 'not_applicable') return [en.budget.absent, null];
  if (amount.measure.state !== 'reported') return [en.unavailable, null];
  // GAA lines have no page citation: they link to the API record.
  return [peso(amount.measure.value), amount.url ?? (stage === 'gaa' ? line.url : null)];
}

// Lines counted by name, most first.
function counted(names: string[]): Bar[] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .toSorted(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([label, value]) => ({ label, value, text: en.budget.lineCount(value) }));
}

export default async function BudgetYearPage(props: Props): Promise<ReactElement> {
  const found = await find(props);
  if (!found)
    return (
      <main>
        <h1>{en.budget.title}</h1>
        <Provenance places={null} />
      </main>
    );
  const { year, lines, stages, dataset } = found;
  const rows: Row[] = lines.map((l) => ({
    id: l.id,
    title: l.title,
    area: areaKey(l),
    agency: l.agency,
    office: l.office,
    merged: l.mergedLines,
    expenseClass: l.expenseClass,
    cells: stages.map((s) => cell(l, s)),
  }));
  // "Not assigned" is not an area, so it comes last.
  const areas = counted(rows.map((r) => en.budget.areas[r.area])).toSorted(
    (a, b) => Number(a.label === en.budget.areas.none) - Number(b.label === en.budget.areas.none),
  );
  return (
    <main>
      <h1>{heading(found)}</h1>
      <h2>{en.budget.limits}</h2>
      <ul>
        {en.budget.limitList.map((limit) => (
          <li key={limit}>{limit}</li>
        ))}
        {!stages.includes('gaa') && <li>{en.budget.stagesNote}</li>}
      </ul>
      <Bars caption={en.budget.perArea} rows={areas} />
      {stages.includes('gaa') && <Bars caption={en.budget.perAgency} rows={counted(rows.map((r) => r.agency)).slice(0, 6)} />}
      <Lines year={year} stages={stages.map((s) => en.budget.stages[s])} rows={rows} />
      <Provenance places={{ dataset, disclaimer: null }} />
    </main>
  );
}
