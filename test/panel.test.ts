import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import type { FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { TownLine } from '../lib/barangays.ts';
import type { State } from '../lib/explorer.ts';
import { pesoShort } from '../lib/format.ts';
import { en } from '../lib/strings.ts';
import type { TownFile } from '../lib/town.ts';
import { load } from './render.ts';

const { Panel } = await load<{ Panel: FunctionComponent<Record<string, unknown>> }>('../app/map/panel.tsx');

const TOWN = '0990100000';
const second = { code: '0990100001', name: 'Second Village' };
const third = { code: '0990100002', name: 'Third Village' };
const line = (id: string, over: Partial<TownLine>): TownLine => ({
  id,
  title: `Synthetic ${id}`,
  agency: 'DPWH',
  year: '2026',
  centavos: 100_000,
  mergedLines: 1,
  url: `https://example.org/${id}`,
  bucket: 'town',
  barangays: [],
  ...over,
});
const file: TownFile = {
  psgc: TOWN,
  name: 'Synthetic Municipality',
  byTitle: true,
  credit: 'Synthetic, CC BY 4.0',
  barangays: [second, third],
  lines: [
    line('hall', { bucket: 'one', barangays: [second], mergedLines: 2 }),
    line('road', { centavos: 200_000, bucket: 'several', barangays: [second, third] }),
    line('wall', { centavos: 400_000 }),
  ],
  twoTowns: [],
};
const state: State = { layers: [], year: 'all', place: TOWN, metric: 'money', barangay: null };

function render(over: Partial<State> = {}, town: TownFile | 'loading' | 'failed' | null = file): string {
  return renderToStaticMarkup(
    createElement(Panel, {
      state: { ...state, ...over },
      go: () => {},
      units: [
        { psgc: TOWN, name: 'Synthetic Municipality' },
        { psgc: '0990200000', name: 'Other Town' },
      ],
      totals: {
        [TOWN]: { all: { centavos: 700_000, lines: 3 } },
        '0990200000': { all: { centavos: 200_000, lines: 1 } },
      },
      town,
    }),
  )
    .replaceAll('<!-- -->', '')
    .replaceAll('&#x27;', "'")
    .replaceAll('&quot;', '"');
}

test('a short peso amount has one decimal', () => {
  assert.equal(pesoShort(69_638_700_000), '₱696.4M');
});

test('a town shows its total, all three buckets and every line', () => {
  const html = render();
  for (const text of ['₱7,000.00', ...Object.values(en.townMoney.buckets), ...file.lines.map((l) => `href="${l.url}"`)])
    assert.ok(html.includes(text), text);
  assert.ok(html.includes('covers 2 lines'));
  assert.ok(html.includes(en.atlas.addedUp(3, '2022 to 2026')));
});

test('an empty year says so and shows no peso sign', () => {
  const html = render({ year: '2023' });
  assert.ok(html.includes(en.atlas.noneYear('Synthetic Municipality', '2023')));
  assert.doesNotMatch(html, /₱/);
});

test('by number of lines, the count is the main figure', () => {
  assert.match(render({ metric: 'lines' }), /class="atlas-total">3 budget lines</);
});

test('the province view lists towns and never sums them', () => {
  const html = render({ place: null }, null);
  assert.ok(html.includes('Other Town'));
  assert.ok(html.includes(en.atlas.noSum));
  assert.doesNotMatch(html, /₱9|9,000|4 budget lines/);
});

test('a selected barangay filters the lines, and an unknown code changes nothing', () => {
  const html = render({ barangay: third.code });
  assert.ok(html.includes(en.atlas.whole));
  assert.ok(html.includes('href="https://example.org/road"'));
  assert.ok(!html.includes('href="https://example.org/wall"'));
  assert.equal(render({ barangay: '0990100999' }), render());
});

test("nothing calls this the town's budget", () => {
  assert.doesNotMatch(render().replaceAll(en.townMoney.caution, ''), /town's budget/i);
});

test('a failed load links to the place page', () => {
  const html = render({}, 'failed');
  assert.ok(html.includes(en.atlas.failed));
  assert.match(html, new RegExp(`href="/places/${TOWN}/?"`));
});

test('the number of lines on the map agrees in number', () => {
  const rest = 'on the map. The rest is counted here, not drawn.';
  assert.equal(en.atlas.onMapLines(37, '50 budget lines'), `37 of 50 budget lines name one barangay and stand ${rest}`);
  assert.equal(en.atlas.onMapLines(1, '1 budget line'), `1 of 1 budget line names one barangay and stands ${rest}`);
  assert.ok(render({ metric: 'lines' }).includes(en.atlas.onMapLines(1, '3 budget lines')));
});

test('irrigation projects show in every year, and only for a town that has them', () => {
  const withOne: TownFile = {
    ...file,
    irrigation: {
      credit: 'Synthetic NIA credit',
      projects: [{ id: 'a', title: 'Synthetic canal', status: 'Synthetic status', allotment: 9_000_000, accomplishment: null }],
    },
  };
  for (const year of ['all', '2023']) {
    const html = render({ year }, withOne);
    for (const text of ['Synthetic canal', 'Synthetic status', en.unavailable, en.agriculture.notes[1], 'Synthetic NIA credit'])
      assert.ok(html.includes(text), text);
  }
  assert.ok(!render().includes(en.agriculture.table));
});
