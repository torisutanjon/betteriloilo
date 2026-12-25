// Server only: reads the budget datasets of the live release, from public/ and never private/.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { readLive } from '../pipeline/store.ts';
import { BudgetLine } from './schemas.ts';
import type { Release } from './schemas.ts';

const Bundle = z.object({ budgetLines: z.array(BudgetLine) });

export function readBudget(dir: string): { datasets: Release['datasets']; lines: BudgetLine[] } | null {
  const release = readLive(dir);
  const datasets =
    release?.datasets.filter((d) => ['budget-gaa', 'budget-2027-proposed'].includes(d.id) && d.files.length > 0) ?? [];
  if (!release || datasets.length === 0) return null;
  const lines = datasets.flatMap(({ id }) =>
    Bundle.parse(JSON.parse(readFileSync(join(dir, 'releases', release.version, 'public', `${id}.json`), 'utf8')))
      .budgetLines,
  );
  return { datasets, lines };
}
