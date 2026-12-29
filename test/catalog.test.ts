import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { matches } from '../lib/catalog.ts';
import type { Release } from '../lib/schemas.ts';
import { exportRelease } from '../pipeline/export.ts';
import { publish } from '../pipeline/store.ts';

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
const site = new URL('../.fixture-out/', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, site), 'utf8');
const page = (): string =>
  read('data/index.html')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');
const release = (): Release => JSON.parse(read('data/release.json')) as Release;

test('the catalog shows each dataset with its provenance', () => {
  const html = page();
  for (const id of ['open', 'closed']) {
    assert.ok(html.includes(`Synthetic ${id}</h2>`), id);
    assert.ok(html.includes(`href="https://example.org/${id}"`), id);
    assert.ok(html.includes(`Synthetic coverage of ${id}`), id);
    assert.ok(html.includes(`Synthetic gap of ${id}`), id);
    assert.ok(html.includes(`Synthetic credit for ${id}`), id);
  }
  assert.match(html, />2026-01-04</);
  assert.match(html, />2024</);
  assert.match(html, /Not downloadable: Synthetic restriction note/);
  assert.ok(html.includes(release().version));
  assert.ok(html.includes('href="/data/release.json"'));
});

test('the catalog and place pages say when a dataset was last checked and if that failed', () => {
  const card = (id: string): string => page().split(`Synthetic ${id}</h2>`)[1].split('</article>')[0];
  const failed = 'The check failed; the previous version is shown.';
  assert.match(card('open'), /Last checked 2026-01-07/);
  assert.ok(!card('open').includes(failed));
  assert.match(card('closed'), /Last checked 2026-01-07/);
  assert.ok(card('closed').includes(failed));
  assert.ok(card('boundaries').includes('A change is under review; the previous version is shown.'));
  assert.ok(!card('population-2024').includes('Last checked'));

  const places = read('places/index.html').replaceAll('<!-- -->', '');
  assert.match(places, /Last checked 2026-01-07/);
  assert.ok(places.includes('A change is under review; the previous version is shown.'));
});

test('every manifest file is exported with its hash, and only those are linked', () => {
  const [open, closed] = release().datasets;
  assert.equal(open.files.length, 3);
  assert.deepEqual(closed.files, []);
  for (const file of open.files) {
    const body = readFileSync(new URL(`data/${file.path}`, site));
    assert.equal(createHash('sha256').update(body).digest('hex'), file.sha256, file.path);
  }
  const links = [...page().matchAll(/<a\b[^>]*href="\/data\/(public\/[^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(
    links,
    release()
      .datasets.flatMap((d) => d.files)
      .map((f) => f.path)
      // Map tiles are counted on the page, not linked.
      .filter((path) => !path.endsWith('.pbf')),
  );
});

test('unverified values appear nowhere in the built site', () => {
  for (const entry of readdirSync(site, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    assert.ok(!readFileSync(path, 'utf8').includes('918273645546'), path);
  }
});

const temp = (t: TestContext): string => {
  const dir = mkdtempSync(join(tmpdir(), 'bilo-export-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test('export refuses a tampered file and writes nothing', (t) => {
  const dir = temp(t);
  const out = temp(t);
  exportRelease(dir, out);
  assert.deepEqual(readdirSync(out), []);

  const [{ sources, snapshots }] = release().datasets;
  const entry = {
    id: 'set',
    title: 'Synthetic',
    schemaVersion: '1',
    sources,
    snapshots,
    period: '2024',
    coverage: 'Synthetic',
    gaps: [],
    records: 1,
    rights: { status: 'permitted' as const, licence: 'CC0', attribution: 'Synthetic', note: null },
    validation: 'passed' as const,
    files: [],
  };
  const version = publish(dir, [{ entry, bundle: '{"a":1}' }], new Date('2026-01-02T00:00:00Z'));
  writeFileSync(join(dir, 'releases', version, 'public/set.json'), '{"a":9}');
  assert.throws(() => exportRelease(dir, out), /hash/);
  assert.equal(existsSync(join(out, 'data')), false);
});

test('search needs every word, ignores case and filters by download', () => {
  const item = { id: 'a', text: 'Administrative Boundaries, Iloilo', downloadable: true };
  assert.equal(matches(item, '', 'all'), true);
  assert.equal(matches(item, '  ILOILO bound ', 'yes'), true);
  assert.equal(matches(item, 'iloilo population', 'all'), false);
  assert.equal(matches(item, '', 'no'), false);
  assert.equal(matches({ ...item, downloadable: false }, '', 'yes'), false);
  assert.equal(matches({ ...item, downloadable: false }, '', 'no'), true);
});

test('search ignores accents in both the text and the query', () => {
  const item = { id: 'a', text: 'Dueñas', downloadable: false };
  assert.equal(matches(item, 'duenas', 'all'), true);
  assert.equal(matches(item, 'Dueñas', 'all'), true);
});
