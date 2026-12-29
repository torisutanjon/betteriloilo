// The header search. Browser-safe: from schemas.ts only types.
import { fold, matches } from './catalog.ts';
import { toQuery } from './explorer.ts';
import type { Area } from './schemas.ts';
import { en } from './strings.ts';
import { LATEST } from './town.ts';

export type Place = [code: string, name: string, type: Area['type']];
export type Open = { place: string | null; barangay: string | null };
export type Entry = { name: string; detail: string; href: string; open?: Open };
export const OPEN = 'open-place';

export const pages: Entry[] = Object.entries(en.nav)
  .filter(([key]) => key !== 'home')
  .map(([key, name]) => ({ name, detail: en.siteSearch.page, href: `/${key}/` }));

export function toEntries(places: Place[]): Entry[] {
  const names = new Map(places.map(([code, name]) => [code, name]));
  return places.map(([code, name, type]) => {
    // A barangay's code starts with its town's first 7 digits.
    const town = `${code.slice(0, 7)}000`;
    const detail = type === 'barangay' ? [en.types[type], names.get(town)].filter(Boolean).join(', ') : en.types[type];
    const open: Open =
      type === 'barangay'
        ? { place: town, barangay: code }
        : { place: type === 'province' ? null : code, barangay: null };
    return { name, detail, href: `/map/${toQuery({ layers: [], year: LATEST, metric: 'money', ...open })}`, open };
  });
}

export function find(entries: Entry[], query: string): Entry[] {
  const q = fold(query.trim());
  if (!q) return [];
  const rank = ({ name }: Entry): number => {
    const folded = fold(name);
    if (folded === q) return 0;
    if (folded.startsWith(q)) return 1;
    return ` ${folded}`.includes(` ${q}`) ? 2 : 3;
  };
  const inTown = (e: Entry): number => (e.open?.barangay ? 1 : 0);
  return entries
    .filter((e) => matches({ id: e.href, text: `${e.name} ${e.detail}`, downloadable: false }, q, 'all'))
    .sort(
      (a, b) =>
        rank(a) - rank(b) || inTown(a) - inTown(b) || a.name.localeCompare(b.name) || a.detail.localeCompare(b.detail),
    );
}
