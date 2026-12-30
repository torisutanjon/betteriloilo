import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import type { Places } from '../lib/places.ts';
import { en } from '../lib/strings.ts';
import { load } from './render.ts';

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
  const { resolveScenes } = await import('../lib/story.ts');
  const missing = resolveScenes(places(null));
  assert.deepEqual(
    missing.map((s) => s.id),
    ['where', 'discover', 'people', 'money', 'building', 'contracts', 'services', 'economy', 'risk', 'explore'],
  );
  assert.deepEqual(
    missing.map((s) => s.status),
    ['available', 'available', 'missing', 'missing', 'missing', 'missing', 'missing', 'missing', 'missing', 'available'],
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

  const gaa = dataset('budget-gaa', 'permitted', null);
  const proposed = dataset('budget-2027-proposed', 'permitted', null);
  const full = resolveScenes(places(null), [gaa, proposed]);
  assert.deepEqual(
    full.slice(3, 6).map((s) => s.status),
    ['available', 'available', 'missing'],
  );
  assert.deepEqual(full[3].sources, [source('boundaries'), source('budget-gaa'), source('budget-2027-proposed')]);
  assert.deepEqual(full[4].sources, [source('boundaries'), source('budget-gaa')]);
  assert.deepEqual(full[5].sources, []);
  assert.ok(full[4].layers.includes('records'));
  assert.deepEqual(
    resolveScenes(places(null), [gaa]).slice(3, 5).map((s) => s.status),
    ['missing', 'available'],
  );
});

test('the last chapters need their datasets and leave the map still', async () => {
  const { resolveScenes } = await import('../lib/story.ts');
  const statuses = (...ids: string[]): string[] =>
    resolveScenes(places(null), ids.map((id) => dataset(id, 'permitted', null)))
      .slice(6)
      .map((s) => s.status);
  assert.deepEqual(statuses(), ['missing', 'missing', 'missing', 'available']);
  assert.deepEqual(statuses('irrigation'), ['missing', 'available', 'missing', 'available']);
  assert.deepEqual(statuses('hazards'), ['missing', 'missing', 'available', 'available']);
  assert.deepEqual(statuses('facilities'), ['available', 'missing', 'missing', 'available']);
  const closed = resolveScenes(places(null), [dataset('hazards', 'unverified', 'Synthetic restriction')]);
  assert.equal(closed[8].status, 'unpublished');
  const last = resolveScenes(places(null)).slice(6);
  for (const s of last) assert.deepEqual([s.camera, s.layers], [last[0].camera, last[0].layers]);
  assert.deepEqual(
    last.map((s) => s.metric),
    [null, 'projects', null, null],
  );
});

test('record counts fall into five classes', async () => {
  const { CLASSES, colorOf } = await import('../lib/story.ts');
  assert.equal(CLASSES.length, 5);
  const [none, low, mid, high, most] = CLASSES.map((c) => c.color);
  assert.deepEqual(
    [0, 1, 49, 50, 99, 100, 199, 200].map(colorOf),
    [none, low, low, mid, mid, high, high, most],
  );
});

// .fixture-out/ is built from synthetic data by test/fixture-site.ts.
const site = new URL('../.fixture-out/', import.meta.url);

test('the homepage tells the story without JavaScript or WebGL', () => {
  const html = readFileSync(new URL('index.html', site), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');
  const section = (id: string): string => new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</div></section>`).exec(html)?.[0] ?? '';
  const nav = /<nav\b[^>]*aria-label="Chapters"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';
  for (const id of ['where', 'discover', 'people', 'money', 'building', 'contracts', 'services', 'economy', 'risk', 'explore']) {
    assert.ok(section(id), `section ${id}`);
    assert.ok(nav.includes(`href="#${id}"`), `nav ${id}`);
  }
  assert.match(html, new RegExp(`<a[^>]*href="/map/"[^>]*>${en.story.skip}</a>`));
  assert.match(html, /<div[^>]*class="stage"[^>]*>\s*<svg\b/);
  assert.doesNotMatch(html, /<canvas\b/);
  assert.ok(section('people').includes('Not published: PSA population terms not verified'));
  assert.ok(section('where').includes('Synthetic credit for boundaries'));

  for (const id of ['money', 'building', 'contracts']) assert.doesNotMatch(section(id), /₱/);
  assert.ok(section('money').includes('number of records, not pesos'));
  assert.ok(section('money').includes('2027 lines are proposed, not enacted'));
  assert.match(section('money'), /<caption>/);
  assert.match(section('money'), /<th scope="col"/);
  for (const year of ['2027', '2026', '2025']) assert.ok(section('money').includes(`href="/budget/${year}/"`), year);
  const building = section('building');
  assert.ok(building.includes('placed on the whole municipality or city, not at its site'));
  for (const [href, label] of [
    ['0990100000', 'Synthetic Municipality'],
    ['0991000000', 'Synthetic City'],
    ['not-placed', en.infrastructure.notPlaced],
  ])
    assert.match(building, new RegExp(`<a[^>]*href="/infrastructure/${href}/"[^>]*>${label}</a>: 1 record<`));
  assert.ok(section('contracts').includes(en.story.status.missing));
  assert.ok(section('contracts').includes('No procurement source with clear reuse rights is in this release.'));
  assert.doesNotMatch(section('contracts'), new RegExp(`<h3>${en.source}</h3>`));

  const services = section('services');
  for (const bar of ['Schools: 22 facilities', 'Health facilities: 1 facility', 'Fire stations: 0 facilities'])
    assert.ok(services.includes(`${bar}<`), bar);
  assert.match(services, /<a[^>]*href="\/facilities\/"/);
  assert.ok(services.includes('not evidence that there is none'));
  assert.ok(services.includes('Synthetic credit for facilities'));
  const economy = section('economy');
  assert.match(economy, /Synthetic Municipality: 2 projects</);
  assert.match(economy, /<a[^>]*href="\/agriculture\/"/);
  assert.doesNotMatch(economy, /₱/);
  const risk = section('risk');
  for (const { name } of Object.values(en.hazards.layers)) assert.ok(risk.includes(name), name);
  for (const note of en.hazards.notes) assert.ok(risk.includes(note), note);
  assert.match(risk, /<a[^>]*href="\/hazards\/"/);
  for (const href of ['map', 'places', 'data'])
    assert.match(section('explore'), new RegExp(`<a[^>]*href="/${href}/"`), href);
});

test('the map worker ships unchanged with the site', () => {
  const sha256 = (path: string | URL): string => createHash('sha256').update(readFileSync(path)).digest('hex');
  const worker = sha256(new URL('../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url));
  const files = readdirSync(new URL('_next/static/', site), { recursive: true, withFileTypes: true });
  assert.ok(files.some((f) => f.isFile() && sha256(join(f.parentPath, f.name)) === worker));
});

test('the sticky map stops at the end of the story', () => {
  // Without the clip the stage hangs one viewport past .story and covers the links and sources below it.
  const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
  assert.match(/^\.story \{[^}]*\}/m.exec(css)?.[0] ?? '', /overflow: clip;/);
});

test('the pause button holds its place before the map is live', () => {
  // Adding it later wraps the controls and shifts the story.
  const html = readFileSync(new URL('index.html', site), 'utf8');
  assert.match(html, new RegExp(`<button[^>]*style="visibility:hidden"[^>]*>${en.story.pause}</button>`));
});

test('the story map writes one name per town, not one per island', async () => {
  type Style = { sources: Record<string, unknown>; layers: { type: string; source?: string }[] };
  const { style } = await load<{ style: (counts: null) => Style }>('../app/story-map.tsx');
  const { layers, sources } = style(null);
  // Point labels, filled from labels() once the shapes arrive.
  assert.deepEqual(layers.filter((l) => l.type === 'symbol').map((l) => l.source), ['names']);
  assert.ok(sources.names);
});

test('a missing page is styled like the rest of the site', () => {
  const html = readFileSync(new URL('404.html', site), 'utf8');
  assert.match(html, /<main[^>]*><h1>Page not found<\/h1>/);
  assert.match(html, /<main[\s\S]*<a[^>]*href="\/"/);
});

test('clicking a town on the live map opens it on the explorer', async () => {
  type Handler = (e: { features?: { properties: { psgc?: string } }[] }) => void;
  const { linkTowns } = await load<{ linkTowns: (map: object, go: (href: string) => void) => void }>(
    '../app/story-map.tsx',
  );
  const handlers: Record<string, Handler> = {};
  const canvas = { style: { cursor: '' } };
  const went: string[] = [];
  linkTowns(
    {
      on: (event: string, layer: string, handler: Handler) => (handlers[`${event} ${layer}`] = handler),
      getCanvas: () => canvas,
    },
    (href) => went.push(href),
  );
  for (const layer of ['units', 'city']) {
    handlers[`mouseenter ${layer}`]({});
    assert.equal(canvas.style.cursor, 'pointer');
    handlers[`mouseleave ${layer}`]({});
    assert.equal(canvas.style.cursor, '');
    handlers[`click ${layer}`]({ features: [{ properties: { psgc: layer } }] });
    handlers[`click ${layer}`]({ features: [] });
  }
  assert.deepEqual(went, ['/map/?place=units', '/map/?place=city']);
});

test('each town on the flat story map links to it on the explorer', () => {
  const html = readFileSync(new URL('index.html', site), 'utf8');
  const stage = /<div[^>]*class="stage"[^>]*>\s*(<svg\b[\s\S]*?<\/svg>)/.exec(html)?.[1] ?? '';
  for (const psgc of ['0990100000', '0991000000'])
    assert.match(stage, new RegExp(`<a[^>]*href="/map/\\?place=${psgc}"[^>]*><title>[^<]+</title><path `));
});

test('the chapter bar shows one chapter, with its neighbours and the full list behind it', () => {
  const html = readFileSync(new URL('index.html', site), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');
  const nav = /<nav\b[^>]*aria-label="Chapters"[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';
  const link = (name: string): string => new RegExp(`<a[^>]*>${name}</a>`).exec(nav)?.[0] ?? '';
  // The first chapter has nothing before it; the link holds its place.
  assert.match(link(en.story.previous), /style="visibility:hidden"/);
  assert.match(link(en.story.next), /href="#discover"/);
  assert.doesNotMatch(link(en.story.next), /visibility/);
  // <details> opens without JavaScript.
  const title = en.story.position(en.story.scenes.where.title, 1, 10);
  assert.match(nav, new RegExp(`<details[^>]*><summary>${title}</summary><ul>`));
  assert.equal(/<ul>[\s\S]*<\/ul>/.exec(nav)?.[0].match(/<li>/g)?.length, 10);
  assert.match(nav, /<a[^>]*href="#where"[^>]*aria-current="true"/);
});
