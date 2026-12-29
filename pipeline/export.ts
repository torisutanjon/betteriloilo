// Copies the live release's public files into the built site. Run after next build.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataDir, readLive } from './store.ts';
import type { Release } from '../lib/schemas.ts';

type File = Release['datasets'][number]['files'][number];

function readChecked(root: string, version: string, { path, sha256 }: File): Buffer {
  if (!path.startsWith('public/') || path.includes('..')) throw new Error(`unexpected file path: ${path}`);
  const body = readFileSync(join(root, path));
  if (createHash('sha256').update(body).digest('hex') !== sha256)
    throw new Error(`public file does not match its hash: ${version}/${path}`);
  return body;
}

// One file of the live release, or null if the manifest does not list it.
export function readPublic(dir: string, path: string): { body: Buffer; mime: string } | null {
  const release = readLive(dir);
  if (release === null) return null;
  const file = release.datasets.flatMap((d) => d.files).find((f) => f.path === path);
  if (!file) return null;
  return { body: readChecked(join(dir, 'releases', release.version), release.version, file), mime: file.mime };
}

export function exportRelease(dir: string, out: string): void {
  const release = readLive(dir);
  if (release === null) return;
  const root = join(dir, 'releases', release.version);
  // Every file is read and checked before anything is written.
  const files = release.datasets
    .flatMap((d) => d.files)
    .map((file) => ({ path: file.path, body: readChecked(root, release.version, file) }));
  files.push({ path: 'release.json', body: readFileSync(join(root, 'public/release.json')) });
  for (const { path, body } of files) {
    const to = join(out, 'data', path);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, body);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) exportRelease(dataDir, 'out');
