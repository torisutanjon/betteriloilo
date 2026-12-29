// Server only: each town's own total, for all years and for each year. Never added across towns.
import { isTown, townFile } from './barangays.ts';
import type { Sum } from './barangays.ts';
import type { Places } from './places.ts';
import type { BudgetLine } from './schemas.ts';
import { addUp, inYear, YEARS } from './town.ts';

export function townTotals(places: Places, lines: BudgetLine[]): Record<string, Record<string, Sum>> {
  const totals: Record<string, Record<string, Sum>> = {};
  for (const town of places.areas.filter(isTown)) {
    const file = townFile(lines, town, places.areas, '');
    totals[file.psgc] = Object.fromEntries(
      ['all', ...YEARS].map((year) => {
        const view = inYear(file, year);
        return [year, addUp(view.lines, view.twoTowns, file.barangays).total];
      }),
    );
  }
  return totals;
}
