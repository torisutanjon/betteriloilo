import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { readBudget } from '../../lib/budget.ts';
import { lineCounts } from '../../lib/infrastructure.ts';
import { Stage } from '../../lib/schemas.ts';
import { en } from '../../lib/strings.ts';
import { dataDir } from '../../pipeline/store.ts';
import { Bars } from '../bars.tsx';
import { Provenance } from '../provenance.tsx';

export const metadata: Metadata = { title: 'Budget - BetterIloilo' };

export default function BudgetPage(): ReactElement {
  const budget = readBudget(dataDir);
  const lines = budget?.lines ?? [];
  const years = [...new Set(lines.map((l) => l.year))].toSorted().toReversed();
  const stagesOf = (year: string): Stage[] => {
    const found = new Set(lines.filter((l) => l.year === year).flatMap((l) => l.amounts.map((a) => a.stage)));
    return Stage.options.filter((s) => found.has(s));
  };
  const counts = lineCounts(lines).map((r) => {
    const n = r.province + r.city + r.none;
    const label = en.budget.yearBar(r.year, r.enacted);
    return { label, value: n, text: en.budget.lineCount(n), href: `/budget/${r.year}/` };
  });
  return (
    <main>
      <h1>{en.budget.title}</h1>
      {budget ? (
        <>
          <p>{en.budget.stagesNote}</p>
          <Bars caption={en.budget.perYear} rows={counts} />
          <ul>
            {years.map((year) => (
              <li key={year}>
                <Link href={`/budget/${year}/`} prefetch={false}>
                  {en.budget.year(year)}
                </Link>
                <ul>
                  {stagesOf(year).map((s) => (
                    <li key={s}>{en.budget.stages[s]}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {budget.datasets.map((dataset) => (
            <Provenance key={dataset.id} places={{ dataset, disclaimer: null }} />
          ))}
        </>
      ) : (
        <Provenance places={null} />
      )}
    </main>
  );
}
