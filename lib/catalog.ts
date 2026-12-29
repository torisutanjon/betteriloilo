export type Item = { id: string; text: string; downloadable: boolean };
export type Only = 'all' | 'yes' | 'no';

// Short forms are spelled out, in both the query and the text.
export const fold = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\bsta\b\.?/g, 'santa')
    .replace(/\bsto\b\.?/g, 'santo')
    .replace(/\b(?:brgy|bgy)\b\.?/g, 'barangay');

export function matches({ text, downloadable }: Item, query: string, only: Only): boolean {
  if (only !== 'all' && downloadable !== (only === 'yes')) return false;
  const haystack = fold(text);
  return fold(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}
