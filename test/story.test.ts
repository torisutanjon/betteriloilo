import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import type { Places } from '../lib/places.ts';
import { en } from '../lib/strings.ts';

const dataset = (id: string, status: 'permitted' | 'unverified', note: string | null): Places['dataset'] => ({
  id,
  title: `Synthetic ${id}`,
  schemaVersion: '1',
  sources: [
    {
      id: 'src',
      organization: 'Synthetic Office',
      landingUrl: `https://example.org/${id}`,
      termsUrl: null,
      access: 'download',
      status: 'verified',
      cadence: null,
    },
  ],
  snapshots: [],
  period: '2024',
  coverage: 'Synthetic coverage',
  gaps: [],
  records: 1,
  rights: { status, licence: 'CC0', attribution: `Synthetic credit for ${id}`, note },
  validation: 'passed',
  files: [],
});

const places = (population: Places['population']): Places => ({
  dataset: dataset('boundaries', 'permitted', null),
  population,
  areas: [],
  units: [],
  disclaimer: null,
});

test('scenes say what can be shown and where it comes from', async () => {
  // A variable specifier, so next build can type-check this file before lib/story.ts exists.
  const path = '../lib/story.ts';
  const { resolveScenes } = (await import(path)) as {
    resolveScenes: (places: Places) => { id: string; status: string; note: string | null; sources: object[] }[];
  };
  const missing = resolveScenes(places(null));
  assert.deepEqual(
    missing.map((s) => s.id),
    ['where', 'discover', 'people'],
  );
  assert.deepEqual(
    missing.map((s) => s.status),
    ['available', 'available', 'missing'],
  );

  const closed = resolveScenes(places(dataset('population-2024', 'unverified', 'Synthetic restriction')));
  assert.equal(closed[2].status, 'unpublished');
  assert.equal(closed[2].note, 'Synthetic restriction');

  const open = resolveScenes(places(dataset('population-2024', 'permitted', null)));
  assert.equal(open[2].status, 'pending');

  const source = (id: string): object => ({
    title: `Synthetic ${id}`,
    period: '2024',
    organization: 'Synthetic Office',
    url: `https://example.org/${id}`,
    credit: `Synthetic credit for ${id}`,
  });
  assert.deepEqual(open[0].sources, [source('boundaries')]);
  assert.deepEqual(open[1].sources, [source('boundaries')]);
  assert.deepEqual(open[2].sources, [source('boundaries'), source('population-2024')]);
});

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
const site = new URL('../.fixture-out/', import.meta.url);

test('the homepage tells the story without JavaScript or WebGL', () => {
  const html = readFileSync(new URL('index.html', site), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');
  const section = (id: string): string => new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`).exec(html)?.[0] ?? '';
  const nav = /<nav\b[^>]*aria-label="Chapters"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';
  for (const id of ['where', 'discover', 'people']) {
    assert.ok(section(id), `section ${id}`);
    assert.ok(nav.includes(`href="#${id}"`), `nav ${id}`);
  }
  const { story } = en as { story?: { skip: string } };
  assert.match(html, new RegExp(`<a[^>]*href="/map/"[^>]*>${story?.skip}</a>`));
  assert.match(html, /<div[^>]*class="stage"[^>]*>\s*<svg\b/);
  assert.doesNotMatch(html, /<canvas\b/);
  assert.ok(section('people').includes('Not published: PSA population terms not verified'));
  assert.ok(section('where').includes('Synthetic credit for boundaries'));
});

test('the map worker ships unchanged with the site', () => {
  const sha256 = (path: string | URL): string => createHash('sha256').update(readFileSync(path)).digest('hex');
  const worker = sha256(new URL('../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url));
  const files = readdirSync(new URL('_next/static/', site), { recursive: true, withFileTypes: true });
  assert.ok(files.some((f) => f.isFile() && sha256(join(f.parentPath, f.name)) === worker));
});
