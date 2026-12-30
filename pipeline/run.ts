import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { Bundle, Snapshot } from '../lib/schemas.ts';
import type { BudgetLine } from '../lib/schemas.ts';
import { download } from './fetch.ts';
import type { Net } from './fetch.ts';
import { findRaw, publish, readChecks, readCurrent, rolledBack, saveRaw, writeAtomic } from './store.ts';
import type { Check, Current, Dataset } from './store.ts';
import type { Adapter, Records, Target } from './types.ts';

export type Result = {
  dataset: string;
  status: 'published' | 'unchanged' | 'quarantined' | 'failed';
  stage: 'discover' | 'fetch' | 'parse' | 'normalize' | 'validate' | null;
  reasons: string[];
  records: number | null;
  snapshotIds: string[];
  fingerprint: string | null;
};
export type Report = {
  startedAt: string;
  version: string | null;
  results: Result[];
  checks: Record<string, Check>;
};
export type Options = {
  dir: string;
  adapters: Adapter[];
  registry?: Adapter[]; // every known adapter, run or not: their rights are applied too
  net: Net;
  accept?: string;
  now?: Date;
};

const sha256 = (text: string | Buffer): string => createHash('sha256').update(text).digest('hex');

const change = (prev: number, next: number): number =>
  prev === next ? 0 : prev === 0 ? Infinity : Math.abs(next - prev) / Math.abs(prev);

function totals(records: Omit<Records, 'layers'>): Map<string, number> {
  const sums = new Map<string, number>();
  for (const { metric, period, measure } of records.observations) {
    const key = `${metric} ${period} ${measure.unit}`;
    sums.set(key, (sums.get(key) ?? 0) + (measure.state === 'reported' ? measure.value : 0));
  }
  return sums;
}

// Reasons carry shares only, never values: they end up in report.json.
export function drift(prev: Omit<Records, 'layers'>, next: Omit<Records, 'layers'>, max: number): string[] {
  const reasons: string[] = [];
  const check = (what: string, share: number): void => {
    if (share > max) reasons.push(`drift: ${what} (${(share * 100).toFixed(2)}%, limit ${max * 100}%)`);
  };
  check('area count changed', change(prev.areas.length, next.areas.length));
  check('observation count changed', change(prev.observations.length, next.observations.length));

  const after = new Map(next.observations.map((o) => [o.id, o]));
  const moved = prev.observations.filter((o) => {
    const n = after.get(o.id);
    return !n || !isDeepStrictEqual([o.areaId, o.metric, o.period, o.measure], [n.areaId, n.metric, n.period, n.measure]);
  });
  check('prior observations changed or missing', moved.length / (prev.observations.length || 1));

  const lines = prev.budgetLines ?? [];
  check('line count changed', change(lines.length, next.budgetLines?.length ?? 0));
  const now = new Map(next.budgetLines?.map((l) => [l.id, l]));
  const compared = (l: BudgetLine): unknown => [
    l.year,
    l.title,
    l.agency,
    l.program,
    l.office,
    l.areaId,
    l.amounts.map(({ stage, measure }) => ({ stage, measure })),
  ];
  const gone = lines.filter((l) => {
    const n = now.get(l.id);
    return !n || !isDeepStrictEqual(compared(l), compared(n));
  });
  check('prior lines changed or missing', gone.length / (lines.length || 1));

  const was = totals(prev);
  const is = totals(next);
  for (const key of new Set([...was.keys(), ...is.keys()]))
    check(`total changed for ${key}`, change(was.get(key) ?? 0, is.get(key) ?? 0));
  return reasons;
}

function previousReasons(previous: Dataset, next: Bundle, max: number): string[] {
  let prev: Bundle;
  try {
    prev = Bundle.parse(JSON.parse(previous.bundle));
  } catch {
    return ['previous bundle cannot be read'];
  }
  const ids = new Set(next.areas.map((a) => a.id));
  const missing = prev.areas.filter((a) => !ids.has(a.id)).map((a) => `prior area missing: ${a.id}`);
  const was = new Map(prev.layers?.map((l) => [l.name, l.sha256]));
  const is = new Map(next.layers?.map((l) => [l.name, l.sha256]));
  // Geometry has no tolerance: any new, missing or changed layer needs accepting.
  const layers = [...new Set([...was.keys(), ...is.keys()])]
    .filter((name) => was.get(name) !== is.get(name))
    .map((name) => `layer changed: ${name}`);
  return [...missing, ...layers, ...drift(prev, next, max)];
}

// A file target reads only a committed, pinned input: never another path on this machine.
function readInput({ file, sha256: pinned, maxBytes }: Target & { file: NonNullable<Target['file']> }): Buffer {
  if (pinned === null || !/^pipeline\/inputs\/[a-z0-9-]+\.csv$/.test(file.path))
    throw new Error(`not a pinned file in pipeline/inputs/: ${file.path}`);
  const body = readFileSync(new URL(`../${file.path}`, import.meta.url));
  if (body.length > maxBytes) throw new Error(`body over ${maxBytes} bytes at ${file.path}`);
  return body;
}

async function ingestOne(
  { dir, net, accept, now = new Date() }: Options,
  adapter: Adapter,
  current: Current | null,
  datasets: Map<string, Dataset>,
): Promise<{ result: Result; dataset?: Dataset }> {
  const result: Result = {
    dataset: adapter.id,
    status: 'failed',
    stage: 'discover',
    reasons: [],
    records: null,
    snapshotIds: [],
    fingerprint: null,
  };
  const quarantine = (reasons: string[], bundle?: unknown): { result: Result } => {
    result.status = 'quarantined';
    result.reasons = reasons;
    if (result.fingerprint !== null) {
      const folder = join(dir, 'quarantine', adapter.id);
      mkdirSync(folder, { recursive: true });
      writeAtomic(join(folder, `${result.fingerprint}.json`), JSON.stringify({ reasons, bundle }));
    }
    return { result };
  };

  try {
    const { areasFrom } = adapter;
    const from = areasFrom === undefined ? undefined : datasets.get(areasFrom);
    if (areasFrom !== undefined && !from) throw new Error(`area registry ${areasFrom} is not released`);
    const registry = from && Bundle.parse(JSON.parse(from.bundle)).areas;
    const targets = adapter.discover();

    result.stage = 'fetch';
    const raws = [];
    const queue = [...targets];
    for (const target of queue) {
      const { file } = target;
      const prior = file ? null : findRaw(dir, adapter.source.id, target.url);
      const got = file
        ? { body: readInput({ ...target, file }), etag: null }
        : await download(target, prior?.etag ?? null, net);
      // download() only answers not-modified when an etag was sent, so prior exists.
      const raw =
        got === 'not-modified'
          ? prior!
          : saveRaw(dir, adapter.source.id, target, got, file ? new Date(file.retrievedAt) : now);
      if (target.sha256 !== null && raw.sha256 !== target.sha256)
        return quarantine([`sha256 ${raw.sha256} is not the pinned ${target.sha256}`]);
      raws.push(raw);
      const url = target.next?.(raw.body);
      if (url) {
        if (queue.length >= 50) throw new Error('over 50 files');
        queue.push({ ...target, url });
      }
    }
    const snapshots = raws.map((raw) =>
      Snapshot.parse({
        id: `${adapter.source.id}-${raw.sha256.slice(0, 12)}`,
        sourceId: adapter.source.id,
        url: raw.url,
        retrievedAt: raw.retrievedAt,
        published: raw.published,
        sha256: raw.sha256,
        mime: raw.mime,
        upstreamRevision: raw.upstreamRevision,
        rights: adapter.rights,
      }),
    );
    result.snapshotIds = snapshots.map((s) => s.id);

    result.stage = 'parse';
    const rows = adapter.parse(raws);
    result.stage = 'normalize';
    const { layers = [], ...records } = adapter.normalize(rows, snapshots, registry);
    const candidate = {
      sources: [adapter.source],
      snapshots,
      ...records,
      ...(areasFrom !== undefined && { areasFrom }),
      ...(layers.length > 0 && {
        layers: layers.map(({ name, features, text, mime = 'application/geo+json' }) => ({
          name,
          mime,
          features,
          bytes: Buffer.byteLength(text),
          sha256: sha256(text),
        })),
      }),
    };

    result.stage = 'validate';
    const parsed = Bundle.safeParse(candidate);
    const bundle = JSON.stringify(parsed.success ? parsed.data : candidate);
    result.fingerprint = sha256(bundle);
    if (!parsed.success)
      return quarantine(
        parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
        candidate,
      );
    result.records =
      parsed.data.observations.length ||
      parsed.data.budgetLines?.length ||
      (parsed.data.layers ?? []).reduce((sum, l) => sum + l.features, 0);
    if (result.records === 0) return quarantine(['no observations'], parsed.data);

    const entry: Dataset['entry'] = {
      id: adapter.id,
      title: adapter.title,
      schemaVersion: '1',
      sources: parsed.data.sources,
      snapshots: parsed.data.snapshots.map(({ rights: _rights, ...snapshot }) => snapshot),
      period: adapter.period,
      coverage: adapter.coverage,
      gaps: adapter.gaps,
      records: result.records,
      rights: adapter.rights,
      validation: 'passed',
      files: [],
    };
    const previous = current?.datasets.get(adapter.id);
    if (
      previous &&
      isDeepStrictEqual({ ...previous.entry, files: [] }, entry) &&
      isDeepStrictEqual(JSON.parse(previous.bundle), parsed.data)
    )
      return { result: { ...result, status: 'unchanged', stage: null } };

    const reasons = previous ? previousReasons(previous, parsed.data, adapter.maxDrift) : [];
    const undone = rolledBack(dir, adapter.id, bundle);
    if (undone !== null) reasons.push(`this bundle was rolled back (release ${undone})`);
    if (reasons.length > 0 && accept !== result.fingerprint) return quarantine(reasons, parsed.data);

    const texts = layers.length > 0 && { layers: Object.fromEntries(layers.map((l) => [l.name, l.text])) };
    return { result: { ...result, status: 'published', stage: null }, dataset: { entry, bundle, ...texts } };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (result.stage === 'parse' || result.stage === 'normalize') return quarantine([message]);
    return { result: { ...result, status: 'failed', reasons: [message] } };
  }
}

export async function ingest(options: Options): Promise<Report> {
  const { dir, adapters, now = new Date() } = options;
  // Throws before anything is written if the current release is damaged.
  const current = readCurrent(dir);
  const datasets = new Map(current?.datasets);
  const checks = readChecks(dir);
  const results: Result[] = [];
  let fresh = false;
  for (const adapter of adapters) {
    const { result, dataset } = await ingestOne({ ...options, now }, adapter, current, datasets);
    results.push(result);
    checks[adapter.id] = { at: now.toISOString(), status: result.status };
    if (dataset) {
      datasets.set(adapter.id, dataset);
      fresh = true;
    }
  }
  // A downgrade must not wait for a good run: the carried-forward files are withdrawn now.
  for (const { id, rights } of options.registry ?? adapters) {
    const old = datasets.get(id);
    if (old?.entry.rights.status === 'permitted' && rights.status !== 'permitted') {
      datasets.set(id, { ...old, entry: { ...old.entry, rights } });
      fresh = true;
    }
  }
  mkdirSync(dir, { recursive: true });
  const version = fresh ? publish(dir, [...datasets.values()], now) : (current?.release.version ?? null);
  const report: Report = { startedAt: now.toISOString(), version, results, checks };
  writeAtomic(join(dir, 'report.json'), JSON.stringify(report, null, 2));
  return report;
}
