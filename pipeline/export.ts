// Copies the live release's public files into the built site. Run after next build.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dataDir, readLive } from './store.ts';

export function exportRelease(dir: string, out: string): void {
  const release = readLive(dir);
  if (release === null) return;
  const root = join(dir, 'releases', release.version);
  // Every file is read and checked before anything is written.
  const files = release.datasets
    .flatMap((d) => d.files)
    .map(({ path, sha256 }) => {
      if (!path.startsWith('public/') || path.includes('..')) throw new Error(`unexpected file path: ${path}`);
      const body = readFileSync(join(root, path));
      if (createHash('sha256').update(body).digest('hex') !== sha256)
        throw new Error(`public file does not match its hash: ${release.version}/${path}`);
      return { path, body };
    });
  files.push({ path: 'release.json', body: readFileSync(join(root, 'public/release.json')) });
  for (const { path, body } of files) {
    const to = join(out, 'data', path);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, body);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) exportRelease(dataDir, 'out');
