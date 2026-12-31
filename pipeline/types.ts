import type { Area, Bundle, BudgetLine, Layer, Period, Rights, Snapshot, Source, Span } from '../lib/schemas.ts';

export type Target = {
  url: string;
  served: string;
  mime: string;
  sha256: string | null;
  upstreamRevision: string | null;
  published: Period | null;
  maxBytes: number;
  // A committed, pinned file under pipeline/inputs/, read instead of requesting the URL.
  file?: { path: string; retrievedAt: string };
  // URL of the following page, read from this one; null on the last.
  next?: (body: Buffer) => string | null;
};

export type Retrieval = Omit<Target, 'served' | 'maxBytes' | 'sha256' | 'next' | 'file'> & {
  sha256: string;
  retrievedAt: string;
  bytes: number;
  etag: string | null;
};

export type Raw = Retrieval & { body: Buffer };

export type Records = Pick<Bundle, 'areas' | 'observations' | 'evidence'> & {
  // text: the file's content; GeoJSON unless mime says otherwise.
  layers?: { name: string; features: number; text: string | Buffer; mime?: Layer['mime'] }[];
  budgetLines?: BudgetLine[];
};

export interface Adapter<Row = unknown> {
  id: string;
  title: string;
  source: Source;
  rights: Rights;
  period: Span;
  coverage: string;
  gaps: string[];
  maxDrift: number;
  // Dataset that owns the areas the observations refer to.
  areasFrom?: string;
  discover(): Target[];
  parse(raws: Raw[]): Row[];
  normalize(rows: Row[], snapshots: Snapshot[], registry?: Area[]): Records;
}
