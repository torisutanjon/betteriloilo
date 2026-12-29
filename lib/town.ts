// One town's money, added up. Safe in the browser: barangays.ts is imported for its types only.
import type { Bucket, Sum, TownLine, TownMoney } from './barangays.ts';

export const YEARS: readonly string[] = ['2022', '2023', '2024', '2025', '2026'];
export const LATEST = YEARS[YEARS.length - 1];
export const METRICS = ['money', 'lines'] as const;
export type Metric = (typeof METRICS)[number];

export type Irrigation = {
  credit: string;
  projects: { id: string; title: string; status: string; allotment: number; accomplishment: number | null }[];
};
export type TownFile = {
  psgc: string;
  name: string;
  byTitle: boolean;
  credit: string; // "<attribution>, <licence>" of budget-gaa; CC BY needs it in the file
  barangays: { code: string; name: string }[]; // all of them, by name
  lines: TownLine[];
  twoTowns: TownLine[];
  irrigation?: Irrigation;
};
export type Added = Omit<TownMoney, 'lines' | 'twoTowns'>;

const add = (sum: Sum, centavos: number): void => {
  sum.centavos += centavos;
  sum.lines++;
};
const noBuckets = (): Record<Bucket, Sum> => ({
  one: { centavos: 0, lines: 0 },
  several: { centavos: 0, lines: 0 },
  town: { centavos: 0, lines: 0 },
});

// The one adding-up, so that pages and map cannot differ.
export function addUp(lines: TownLine[], twoTowns: TownLine[], barangays: { code: string; name: string }[]): Added {
  const own = new Map(barangays.map(({ code, name }) => [code, { code, name, centavos: 0, lines: 0, shared: 0 }]));
  const total: Sum = { centavos: 0, lines: 0 };
  const buckets = noBuckets();
  for (const line of lines) {
    add(total, line.centavos);
    add(buckets[line.bucket], line.centavos);
    for (const { code } of line.barangays) {
      const barangay = own.get(code)!;
      if (line.bucket === 'one') add(barangay, line.centavos);
      else barangay.shared++;
    }
  }
  const credited = [...own.values()]
    .filter((b) => b.lines > 0 || b.shared > 0)
    .sort((a, b) => b.centavos - a.centavos || a.name.localeCompare(b.name));
  const named = new Set([...credited, ...twoTowns.flatMap((l) => l.barangays)].map((b) => b.code));
  return { total, buckets, barangays: credited, unnamed: own.size - named.size };
}

export function inYear(file: TownFile, year: string): TownFile {
  if (year === 'all') return file;
  const of = (lines: TownLine[]): TownLine[] => lines.filter((l) => l.year === year);
  return { ...file, lines: of(file.lines), twoTowns: of(file.twoTowns) };
}

export const valueOf = (sum: Sum, metric: Metric): number => (metric === 'money' ? sum.centavos : sum.lines);

// Each value over the largest. Linear, never log.
export function shares(values: Record<string, number>): Record<string, number> {
  const largest = Math.max(0, ...Object.values(values));
  if (largest <= 0) return {};
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value / largest]));
}

export function byYear(lines: TownLine[]): { year: string; buckets: Record<Bucket, Sum> }[] {
  return YEARS.map((year) => {
    const buckets = noBuckets();
    for (const line of lines) if (line.year === year) add(buckets[line.bucket], line.centavos);
    return { year, buckets };
  });
}
