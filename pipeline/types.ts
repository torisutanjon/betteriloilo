import type { Area, Bundle, Period, Rights, Snapshot, Source } from '../lib/schemas.ts';

export type Target = {
  url: string;
  served: string;
  mime: string;
  sha256: string | null;
  upstreamRevision: string | null;
  published: Period | null;
  maxBytes: number;
};

export type Retrieval = Omit<Target, 'served' | 'maxBytes' | 'sha256'> & {
  sha256: string;
  retrievedAt: string;
  bytes: number;
  etag: string | null;
};

export type Raw = Retrieval & { body: Buffer };

export type Records = Pick<Bundle, 'areas' | 'observations' | 'evidence'> & {
  layers?: { name: string; features: number; text: string }[];
};

export interface Adapter<Row = unknown> {
  id: string;
  title: string;
  source: Source;
  rights: Rights;
  period: Period;
  coverage: string;
  gaps: string[];
  maxDrift: number;
  // Dataset that owns the areas the observations refer to.
  areasFrom?: string;
  discover(): Target[];
  parse(raws: Raw[]): Row[];
  normalize(rows: Row[], snapshots: Snapshot[], registry?: Area[]): Records;
}
