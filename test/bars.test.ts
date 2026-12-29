import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import type { FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { en } from '../lib/strings.ts';
import { load } from './render.ts';

const { Bars } = await load<{ Bars: FunctionComponent<Record<string, unknown>> }>('../app/bars.tsx');
const render = (values: number[]): string =>
  renderToStaticMarkup(
    createElement(Bars, {
      caption: 'Synthetic caption',
      rows: values.map((value, i) => ({ label: `Row ${i + 1}`, value, text: `${value} lines` })),
    }),
  ).replaceAll('<!-- -->', '');

test('bar widths are linear against the largest', () => {
  const html = render([2, 1]);
  assert.match(html, /<figcaption>Synthetic caption<\/figcaption>/);
  assert.match(html, /Row 1: 2 lines<span[^>]*aria-hidden="true"><span style="width:100%/);
  assert.match(html, /Row 2: 1 lines<span[^>]*aria-hidden="true"><span style="width:50%/);
  assert.equal(render([0, 0]).match(/width:0%/g)?.length, 2);
  assert.equal(render([]), '');
});

test('rows past the limit wait in a closed list', () => {
  const html = render(Array.from({ length: 11 }, (_, i) => 11 - i));
  const [first, rest] = html.split('<details>');
  assert.ok(first.includes('Row 10:') && !first.includes('Row 11:'));
  assert.ok(rest.includes('Row 11:') && rest.includes(en.atlas.rest(1)));
});

test('the home page draws the relief of the latest budget year', () => {
  const html = readFileSync(new URL('../.fixture-out/index.html', import.meta.url), 'utf8')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    .replaceAll('<!-- -->', '');
  const hero = /<figure class="relief">[\s\S]*?<\/figure>/.exec(html)?.[0] ?? '';
  assert.match(hero, /<svg[^>]*aria-hidden="true"/);
  // Only the fixture City has a 2026 line naming it.
  assert.equal(hero.match(/<polygon\b/g)?.length, 1);
  assert.match(hero, /<figcaption>[^<]*2026[^<]*Synthetic City[^<]*₱/);
  assert.ok(hero.includes(en.townMoney.caution.replaceAll("'", '&#x27;')));
});
