// The names of the released map tiles, from the file list of a dataset.
export const tileNames = (files: { path: string }[]): string[] =>
  files.filter((f) => f.path.endsWith('.pbf')).map((f) => f.path.slice(f.path.lastIndexOf('/') + 1, -'.pbf'.length));
