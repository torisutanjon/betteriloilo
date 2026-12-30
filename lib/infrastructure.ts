// Server only: groups released budget lines into infrastructure projects.
import { readBudget } from './budget.ts';
import { readPlaces } from './places.ts';
import type { Places } from './places.ts';
import type { Area, BudgetLine, Release } from './schemas.ts';

export type Project = {
  id: string; // first line's id
  title: string;
  agency: string;
  areaId: string | null;
  placeIds: string[]; // area ids; [] = not placed
  lines: BudgetLine[]; // newest year first; never summed
};

const DPWH = 'Department of Public Works and Highways (DPWH)';
const DA = 'Department of Agriculture (DA)';
const NIA = 'National Irrigation Administration';

const enacted = (line: BudgetLine): boolean => line.amounts.some((a) => a.stage === 'gaa');

export function agencyOf(line: BudgetLine): string | null {
  const department = line.url.split('/departments/')[1]?.split(/[/?]/)[0];
  if (department === '18' || department === 'department-of-public-works-and-highways')
    // A FY2027 line with an expense class is an office cost, not a project.
    return enacted(line) || line.expenseClass === null ? DPWH : null;
  if (department === '05' || department === 'department-of-agriculture')
    return /\bFMR|farm.to.market/i.test(`${line.title}\n${line.program ?? ''}`) ? DA : null;
  if (department === '35' || department === 'budgetary-support-to-government-corporations') {
    if (!/irrigat/i.test(`${line.title}\n${line.program ?? ''}\n${line.agency}`)) return null;
    return /national irrigation administration|\bNIA\b/i.test(line.agency) ? NIA : line.agency;
  }
  return null;
}

export const fold = (text: string): string =>
  text
    .replaceAll('±', 'ñ')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\bsta\.? barbara\b/g, 'santa barbara')
    .replace(/\bmiag-ao\b/g, 'miagao');

export function placesIn(title: string, areas: Area[]): string[] {
  const text = fold(title);
  const named = areas.filter(({ name, type }) => {
    if (type !== 'municipality' && type !== 'component_city') return false;
    const escaped = fold(name.replace(/^City of /, '')).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(
      String.raw`(?<![\w-])${escaped}(?: city)?\s*,\s*(?:province of )?iloilo\b(?!\s+city|[-–]\w)`,
    ).test(text);
  });
  return [...new Set(named.map((a) => a.id))];
}

export function placeIds(line: BudgetLine, areas: Area[]): string[] {
  return line.areaId === 'iloilo-city' ? ['iloilo-city'] : placesIn(line.title, areas);
}

export function toProjects(lines: BudgetLine[], areas: Area[]): Project[] {
  const groups = new Map<string, { agency: string; line: BudgetLine }[]>();
  for (const line of lines) {
    const agency = agencyOf(line);
    if (agency === null) continue;
    const key = `${enacted(line) ? 'enacted' : 'proposed'} ${line.originalId}`;
    const group = groups.get(key) ?? [];
    groups.set(key, group);
    group.push({ agency, line });
  }
  return [...groups.values()].map((group) => {
    group.sort((a, b) => b.line.year.localeCompare(a.line.year));
    const [{ agency, line }] = group;
    return {
      id: line.id,
      title: line.title,
      agency,
      areaId: line.areaId,
      placeIds: placeIds(line, areas),
      lines: group.map((g) => g.line),
    };
  });
}

export function readInfrastructure(
  dir: string,
): { projects: Project[]; places: Places; datasets: Release['datasets'] } | null {
  const budget = readBudget(dir);
  const places = readPlaces(dir);
  if (!budget || !places) return null;
  return { projects: toProjects(budget.lines, places.areas), places, datasets: budget.datasets };
}

// Enacted records only. A project naming two places counts once in each.
export function enactedCounts(projects: Project[], areas: Area[]): { byPlace: Record<string, number>; notPlaced: number } {
  const codes = new Map(
    areas
      .filter((a) => ['municipality', 'component_city', 'highly_urbanized_city'].includes(a.type))
      .map((a) => [a.id, a.psgc.code]),
  );
  const byPlace = Object.fromEntries([...codes.values()].map((code) => [code, 0]));
  let notPlaced = 0;
  for (const { placeIds, lines } of projects) {
    if (!enacted(lines[0])) continue;
    if (placeIds.length === 0) notPlaced++;
    for (const id of placeIds) {
      const code = codes.get(id);
      if (code === undefined) throw new Error(`unknown place: ${id}`);
      byPlace[code]++;
    }
  }
  return { byPlace, notPlaced };
}

export function lineCounts(
  lines: BudgetLine[],
): { year: string; enacted: boolean; province: number; city: number; none: number }[] {
  const rows = new Map<string, ReturnType<typeof lineCounts>[number]>();
  for (const line of lines) {
    const key = `${line.year} ${enacted(line)}`;
    const row = rows.get(key) ?? { year: line.year, enacted: enacted(line), province: 0, city: 0, none: 0 };
    rows.set(key, row);
    if (line.areaId === null) row.none++;
    else if (line.areaId === 'iloilo-province') row.province++;
    else if (line.areaId === 'iloilo-city') row.city++;
    else throw new Error(`unexpected budget area: ${line.areaId}`);
  }
  return [...rows.values()].sort((a, b) => b.year.localeCompare(a.year) || Number(b.enacted) - Number(a.enacted));
}
