export type Item = { id: string; text: string; downloadable: boolean };
export type Only = 'all' | 'yes' | 'no';

export function matches({ text, downloadable }: Item, query: string, only: Only): boolean {
  if (only !== 'all' && downloadable !== (only === 'yes')) return false;
  const haystack = text.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}
