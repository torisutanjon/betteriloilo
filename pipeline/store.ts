import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { Layer, Release } from '../lib/schemas.ts';
import { areasCsv } from './csv.ts';
import type { Raw, Retrieval, Target } from './types.ts';

export type Dataset = { entry: Release['datasets'][number]; bundle: string; layers?: Record<string, string | Buffer> };
export type Current = { release: Release; datasets: Map<string, Dataset> };

export const dataDir = process.env.BILO_DATA_DIR ?? 'data';

const Checks = z.record(
  z.string(),
  z.object({ at: z.iso.datetime(), status: z.enum(['published', 'unchanged', 'quarantined', 'failed']) }),
);
export type Check = z.infer<typeof Checks>[string];

const VERSION = /^\d{4}-\d{2}-\d{2}\.\d+$/;
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SHA256 = /^[a-f0-9]{64}$/;

const sha256 = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');

function checkId(id: string): string {
  if (!ID.test(id)) throw new Error(`invalid id: ${id}`);
  return id;
}

const EXTENSION: Record<Layer['mime'], string> = {
  'application/geo+json': 'geojson',
  'application/vnd.mapbox-vector-tile': 'pbf',
};
const layerFile = ({ name, mime }: Pick<Layer, 'name' | 'mime'>): string => `${name}.${EXTENSION[mime]}`;

// Layer names become file names, so they are validated here before any path is built.
const layersOf = (bundle: string): Layer[] => z.array(Layer).parse(JSON.parse(bundle).layers ?? []);

function ifExists<T>(read: () => T): T | null {
  try {
    return read();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

const list = (dir: string): string[] => ifExists(() => readdirSync(dir)) ?? [];

export function writeAtomic(path: string, text: string): void {
  const temp = `${path}.${process.pid}.tmp`;
  writeFileSync(temp, text, { flush: true });
  renameSync(temp, path);
}

function readRaw(dir: string): Raw {
  const retrieval = JSON.parse(readFileSync(join(dir, 'retrieval.json'), 'utf8')) as Retrieval;
  const body = readFileSync(join(dir, 'body'));
  const hash = sha256(body);
  if (hash !== retrieval.sha256 || !dir.endsWith(hash)) throw new Error(`raw body does not match its hash: ${dir}`);
  return { ...retrieval, body };
}

export function findRaw(dir: string, sourceId: string, url: string): Raw | null {
  const root = join(dir, 'raw', checkId(sourceId));
  const [newest] = list(root)
    .filter((name) => SHA256.test(name))
    .map((name) => ({ name, ...(JSON.parse(readFileSync(join(root, name, 'retrieval.json'), 'utf8')) as Retrieval) }))
    .filter((r) => r.url === url)
    .sort((a, b) => b.retrievedAt.localeCompare(a.retrievedAt));
  return newest ? readRaw(join(root, newest.name)) : null;
}

export function saveRaw(
  dir: string,
  sourceId: string,
  t: Target,
  got: { body: Buffer; etag: string | null },
  now: Date,
): Raw {
  const root = join(dir, 'raw', checkId(sourceId));
  const hash = sha256(got.body);
  const path = join(root, hash);
  if (existsSync(path)) return readRaw(path);

  const retrieval: Retrieval = {
    url: t.url,
    mime: t.mime,
    upstreamRevision: t.upstreamRevision,
    published: t.published,
    sha256: hash,
    retrievedAt: now.toISOString(),
    bytes: got.body.length,
    etag: got.etag,
  };
  mkdirSync(root, { recursive: true });
  const temp = mkdtempSync(join(root, '.tmp-'));
  try {
    writeFileSync(join(temp, 'body'), got.body, { mode: 0o444, flush: true });
    writeFileSync(join(temp, 'retrieval.json'), JSON.stringify(retrieval), { mode: 0o444, flush: true });
    renameSync(temp, path);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  return { ...retrieval, body: got.body };
}

function readPointer(dir: string): string | null {
  const version = ifExists(() => readFileSync(join(dir, 'current'), 'utf8'))?.trim() ?? null;
  if (version !== null && !VERSION.test(version)) throw new Error(`current is not a version: ${version}`);
  return version;
}

const readRelease = (dir: string, version: string): Release =>
  Release.parse(JSON.parse(readFileSync(join(dir, 'releases', version, 'public', 'release.json'), 'utf8')));

function readVersion(dir: string, version: string): Current {
  const root = join(dir, 'releases', version);
  const release = readRelease(dir, version);
  const datasets = new Map<string, Dataset>();
  for (const entry of release.datasets) {
    const bundle = readFileSync(join(root, 'private', `${entry.id}.json`), 'utf8');
    // Public path to the private copy of the same bytes; no other path is accepted from disk.
    const copies = new Map<string, string | Buffer>([[`public/${entry.id}.json`, bundle]]);
    const layers: Record<string, string | Buffer> = {};
    for (const layer of layersOf(bundle)) {
      const body = readFileSync(join(root, 'private', entry.id, layerFile(layer)));
      // Vector tiles are binary: decoding them as text would change their bytes.
      const text = layer.mime === 'application/geo+json' ? body.toString('utf8') : body;
      if (sha256(text) !== layer.sha256)
        throw new Error(`private layer does not match its hash: ${version}/${entry.id}/${layer.name}`);
      layers[layer.name] = text;
      copies.set(`public/${entry.id}/${layerFile(layer)}`, text);
    }
    for (const file of entry.files) {
      const copy = copies.get(file.path);
      // The CSV is derived at publish and has no private copy.
      if (copy === undefined && file.path !== `public/${entry.id}/areas.csv`) throw new Error(`unexpected file path: ${file.path}`);
      if (sha256(readFileSync(join(root, file.path))) !== file.sha256)
        throw new Error(`public file does not match its hash: ${version}/${file.path}`);
      // publish() writes the same bytes to both, and republishes the private copy.
      if (copy !== undefined && sha256(copy) !== file.sha256) throw new Error(`private copy does not match its hash: ${version}/${file.path}`);
    }
    datasets.set(entry.id, { entry, bundle, ...(Object.keys(layers).length > 0 && { layers }) });
  }
  return { release, datasets };
}

// The live release from its public manifest only; never reads private/.
export function readLive(dir: string): Release | null {
  const version = readPointer(dir);
  return version === null ? null : readRelease(dir, version);
}

export function readCurrent(dir: string): Current | null {
  const version = readPointer(dir);
  return version === null ? null : readVersion(dir, version);
}

export function rolledBack(dir: string, id: string, bundle: string): string | null {
  checkId(id);
  const releases = join(dir, 'releases');
  const found = list(releases).find(
    (version) =>
      VERSION.test(version) &&
      existsSync(join(releases, version, 'rolled-back')) &&
      ifExists(() => readFileSync(join(releases, version, 'private', `${id}.json`), 'utf8')) === bundle,
  );
  return found ?? null;
}

// When each dataset was last checked and how that went, from the last run's report.
export function readChecks(dir: string): Record<string, Check> {
  const text = ifExists(() => readFileSync(join(dir, 'report.json'), 'utf8'));
  return text === null ? {} : z.object({ checks: Checks.default({}) }).parse(JSON.parse(text)).checks;
}

// ponytail: no lock; CI is kept to one run at a time by the concurrency group in data.yml, local runs are not guarded
export function publish(dir: string, datasets: Dataset[], now: Date): string {
  const releases = join(dir, 'releases');
  const date = now.toISOString().slice(0, 10);
  const taken = list(releases)
    .filter((name) => VERSION.test(name) && name.startsWith(`${date}.`))
    .map((name) => Number(name.slice(date.length + 1)));
  const version = `${date}.${Math.max(0, ...taken) + 1}`;

  if (new Set(datasets.map((d) => d.entry.id)).size !== datasets.length) throw new Error('duplicate dataset id');
  const bundles = new Map(datasets.map((d) => [d.entry.id, JSON.parse(d.bundle)]));
  for (const [id, { areasFrom, observations, budgetLines = [] }] of bundles) {
    if (areasFrom === undefined) continue;
    const areas = new Set(bundles.get(areasFrom)?.areas.map((a: { id: string }) => a.id));
    for (const { areaId } of [...observations, ...budgetLines])
      if (areaId !== null && !areas.has(areaId)) throw new Error(`${id}: area ${areaId} is not in ${areasFrom}`);
  }
  const file = (path: string, mime: string, text: string | Buffer): Release['datasets'][number]['files'][number] => ({
    path,
    mime,
    bytes: Buffer.byteLength(text),
    sha256: sha256(text),
  });
  const layered = datasets.map(({ entry, bundle, layers = {} }) => {
    const declared = layersOf(bundle);
    if (
      Object.keys(layers).length !== declared.length ||
      declared.some((l) => !Object.hasOwn(layers, l.name) || sha256(layers[l.name]) !== l.sha256)
    )
      throw new Error(`layer texts do not match the bundle: ${entry.id}`);
    return declared.map(({ name, mime }) => ({ name, mime, text: layers[name] }));
  });
  const csvs = datasets.map(({ entry }) => {
    const areas = bundles.get(entry.id).areas;
    return entry.rights.status === 'permitted' && areas?.length ? areasCsv(areas) : null;
  });
  const release = Release.parse({
    version,
    publishedAt: now.toISOString(),
    previousVersion: readPointer(dir),
    datasets: datasets.map(({ entry, bundle }, i) => ({
      ...entry,
      files:
        entry.rights.status === 'permitted'
          ? [
              file(`public/${entry.id}.json`, 'application/json', bundle),
              ...layered[i].map((l) => file(`public/${entry.id}/${layerFile(l)}`, l.mime, l.text)),
              ...(csvs[i] === null ? [] : [file(`public/${entry.id}/areas.csv`, 'text/csv', csvs[i])]),
            ]
          : [],
    })),
  });

  mkdirSync(releases, { recursive: true });
  const temp = mkdtempSync(join(releases, '.tmp-'));
  try {
    const write = (path: string, text: string | Buffer): void => {
      mkdirSync(dirname(join(temp, path)), { recursive: true });
      writeFileSync(join(temp, path), text, { flush: true });
    };
    write('public/release.json', JSON.stringify(release));
    datasets.forEach(({ bundle }, i) => {
      const { id, files } = release.datasets[i];
      write(`private/${id}.json`, bundle);
      for (const l of layered[i]) write(`private/${id}/${layerFile(l)}`, l.text);
      if (files.length === 0) return;
      write(`public/${id}.json`, bundle);
      for (const l of layered[i]) write(`public/${id}/${layerFile(l)}`, l.text);
      if (csvs[i] !== null) write(`public/${id}/areas.csv`, csvs[i]);
    });
    renameSync(temp, join(releases, version));
    writeAtomic(join(dir, 'current'), version);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  return version;
}

export function rollback(dir: string): string {
  const version = readPointer(dir);
  const previous = version === null ? null : readRelease(dir, version).previousVersion;
  if (version === null || previous === null) throw new Error('no previous release to roll back to');
  readVersion(dir, previous);
  writeFileSync(join(dir, 'releases', version, 'rolled-back'), '', { flush: true });
  writeAtomic(join(dir, 'current'), previous);
  return previous;
}
