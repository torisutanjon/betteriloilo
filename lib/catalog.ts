export type Item = { id: string; text: string; downloadable: boolean };
export type Only = 'all' | 'yes' | 'no';

const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function matches({ text, downloadable }: Item, query: string, only: Only): boolean {
  if (only !== 'all' && downloadable !== (only === 'yes')) return false;
  const haystack = fold(text);
  return fold(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}
