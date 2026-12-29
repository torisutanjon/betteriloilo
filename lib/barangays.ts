// Server only: which of a town's barangays a budget line title names. When unsure, 'town'.
import { fold, placesIn } from './infrastructure.ts';
import type { Area } from './schemas.ts';

export type Bucket = 'one' | 'several' | 'town';
export type Match = { bucket: Bucket; codes: string[] };

type Name = { pattern: RegExp; areas: Area[] };
type Found = { end: number; areas: Area[] };

const NUMERALS = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix'];
const MARKER = /\bbarangay\b[\s.,]*/g;
const NOT_A_NAME = /^(?:sitio|hall|roads?|multi|health|services|social|center|captain)\b/;
const JOIN = /^\s*(to\b|and\b|&|\/|-)\s*(?:barangay\b[\s.,]*)?/;

const normalise = (text: string): string =>
  fold(text)
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/\bsta\.(?!\s*\d)\s*/g, 'santa ')
    .replace(/\bsto\.\s*/g, 'santo ')
    .replace(/\bpob\b\.?/g, 'poblacion ')
    .replace(/\b(?:brgys?|bgy|bga|barangays)\b\.?\s*/g, 'barangay ')
    .replace(/\b(?=[ivx])(x{0,3})(ix|iv|v?i{0,3})\b(?<=[ivx])/g, (_, tens: string, units: string) =>
      String(tens.length * 10 + NUMERALS.indexOf(units)),
    )
    .replace(/\s+/g, ' ')
    .replace(/ (?=[,;)])/g, '')
    .trim();

const squash = (name: string): string =>
  name
    .replace(/\([^)]*\)/g, '')
    .trim()
    .replace(/^barangay /, '')
    .replace(/(?<=.) poblacion$/, '')
    .replace(/[^a-z0-9]/g, '');

// Optional spaces, dots or hyphens between characters, but never inside a number: "1-1" is not 11.
const loose = (key: string): string => key.replace(/(?<=.)(?!(?<=\d)\d)(?=.)/g, '[ .-]*');

function namesOf(barangays: Area[]): Name[] {
  const byKey = new Map<string, Area[]>();
  for (const barangay of barangays) {
    const key = squash(normalise(barangay.name));
    byKey.set(key, [...(byKey.get(key) ?? []), barangay]);
  }
  return [...byKey]
    .sort(([a], [b]) => b.length - a.length)
    .map(([key, areas]) => ({
      pattern: new RegExp(String.raw`^${loose(key)}(?:[ .-]*poblacion)?(?![a-z0-9])(?:\s*\([^()]*\))?`),
      areas,
    }));
}

function read(text: string, at: number, names: Name[]): Found | null {
  for (const { pattern, areas } of names) {
    const match = pattern.exec(text.slice(at));
    if (match) return { end: at + match[0].length, areas };
  }
  return null;
}

export function matchBarangays(title: string, town: Area, areas: Area[]): Match {
  const names = namesOf(areas.filter((a) => a.type === 'barangay' && a.parentId === town.id));
  const text = normalise(title);
  const found: Area[][] = [];
  const marked: [number, number][] = [];
  let unresolved = false;

  for (const marker of text.matchAll(MARKER)) {
    let at = marker.index + marker[0].length;
    if (NOT_A_NAME.test(text.slice(at))) continue;
    let name = read(text, at, names);
    if (!name) unresolved = true;
    while (name) {
      found.push(name.areas);
      marked.push([at, name.end]);
      const join = JOIN.exec(text.slice(name.end));
      if (!join) break;
      at = name.end + join[0].length;
      name = read(text, at, names);
      if (!name && join[1] !== '-') unresolved = true;
    }
  }

  // A comma part counts only if all of it is known names.
  for (const [part] of text.replace(/\([^()]*\)/g, ' ').matchAll(/[^,;]+/g)) {
    const whole = part.trim().replace(/^barangay /, '');
    if (!/[a-z]/.test(whole)) continue;
    const inPart: Area[][] = [];
    let name = read(whole, 0, names);
    while (name) {
      inPart.push(name.areas);
      if (name.end === whole.length) {
        found.push(...inPart);
        break;
      }
      const join = JOIN.exec(whole.slice(name.end));
      name = join && read(whole, name.end + join[0].length, names);
    }
  }

  const matched = new Set<string>();
  for (const candidates of found) {
    const fits =
      candidates.length === 1
        ? candidates
        : candidates.filter((a) => {
            const district = /\((.*)\)/.exec(normalise(a.name))?.[1];
            return district !== undefined && new RegExp(String.raw`\b${loose(squash(district))}\b`).test(text);
          });
    if (fits.length === 1) matched.add(fits[0].psgc.code);
    else unresolved = true;
  }

  const codes = [...matched];
  if (codes.length > 1 || (codes.length === 1 && unresolved)) return { bucket: 'several', codes };
  // Only marked names are hidden, so "Dingle, Iloilo" still reads as the town.
  let outside = text;
  for (const [start, end] of marked) outside = outside.slice(0, start) + '#'.repeat(end - start) + outside.slice(end);
  const elsewhere = placesIn(outside, areas).some((id) => id !== town.id);
  return codes.length === 1 && !elsewhere ? { bucket: 'one', codes } : { bucket: 'town', codes: [] };
}
