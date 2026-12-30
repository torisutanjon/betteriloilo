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

// A searchable page. `also` holds words people type, `text` the rest of what the page says.
export type Topic = { name: string; detail: string; href: string; also?: string; text?: string; place?: true };
export const PER_PAGE = 5;

export const wordsOf = (s: string): string[] =>
  fold(s)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

export function placeTopics(places: Place[]): Topic[] {
  const entries = toEntries(places);
  return places
    .map(([code, , type], i) => ({ code, type, ...entries[i] }))
    .sort((a, b) => Number(a.type === 'barangay') - Number(b.type === 'barangay'))
    .map(({ code, name, detail }): Topic => ({ name, detail, href: `/places/${code}/`, place: true }));
}

const STOP = new Set('a an and are about for from in is of on or the to what where'.split(' '));
const spaced = (s: string): string => ` ${wordsOf(s).join(' ')}`;

export function rank(topics: Topic[], query: string): Topic[] {
  const all = wordsOf(query);
  const kept = all.filter((w) => !STOP.has(w));
  const words = [
    ...new Set((kept.length > 0 ? kept : all).map((w) => (w.length > 4 ? w.replace(/(?:ies|es|s)$/, '') : w))),
  ];
  // ponytail: rebuilds fields per query; no typo tolerance
  const hits = topics.map((t) => {
    const fields: [number, string][] = [
      [8, spaced(`${t.name} ${t.also ?? ''}`)],
      [t.place ? 4 : 7, spaced(t.detail)],
      [2, spaced(t.text ?? '')],
    ];
    return words.map((w) => fields.find(([, text]) => text.includes(` ${w}`))?.[0] ?? 0);
  });
  const idf = words.map((_, i) => Math.log(1 + topics.length / hits.filter((h) => h[i] > 0).length));
  return topics
    .map((topic, i) => ({ topic, score: hits[i].reduce((sum, weight, w) => sum + (weight && weight * idf[w]), 0) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.topic.name.length - b.topic.name.length)
    .map(({ topic }) => topic);
}

export function paginate<T>(
  all: T[],
  page: string | null,
  size = PER_PAGE,
): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(all.length / size));
  const n = Number(page);
  const current = Number.isInteger(n) ? Math.min(Math.max(n, 1), pages) : 1;
  return { items: all.slice((current - 1) * size, current * size), page: current, pages };
}

export const searchHref = (q: string, page = 1): string =>
  `/search/?${new URLSearchParams({ q, ...(page > 1 && { page: String(page) }) })}`;

// Which results a page was opened from, per tab. sessionStorage may be blocked and throw.
const backKey = (path: string): string => `results:${path.replace(/\/$/, '')}`;

export function rememberResults(href: string, results: string): void {
  try {
    sessionStorage.setItem(backKey(href.split('?')[0]), results);
  } catch {
    // No back link, nothing else is lost.
  }
}

export function resultsFor(path: string): string | null {
  try {
    return sessionStorage.getItem(backKey(path));
  } catch {
    return null;
  }
}
