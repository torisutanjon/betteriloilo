import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const pages = [
  'out/index.html',
  'out/data/index.html',
  'out/places/index.html',
  'out/map/index.html',
  'out/budget/index.html',
  'out/infrastructure/index.html',
  'out/agriculture/index.html',
  'out/culture/index.html',
  'out/transport/index.html',
  'out/hazards/index.html',
  'out/feedback/index.html',
  'out/about/index.html',
  '.fixture-out/index.html',
  '.fixture-out/data/index.html',
  '.fixture-out/places/index.html',
  '.fixture-out/places/0990000000/index.html',
  '.fixture-out/places/0990100000/index.html',
  '.fixture-out/places/0990100001/index.html',
  '.fixture-out/places/0991000000/index.html',
  '.fixture-out/map/index.html',
  '.fixture-out/budget/index.html',
  '.fixture-out/budget/2026/index.html',
  '.fixture-out/budget/2027/index.html',
  '.fixture-out/infrastructure/index.html',
  '.fixture-out/infrastructure/0990100000/index.html',
  '.fixture-out/infrastructure/0991000000/index.html',
  '.fixture-out/infrastructure/not-placed/index.html',
  '.fixture-out/agriculture/index.html',
  '.fixture-out/culture/index.html',
  '.fixture-out/transport/index.html',
  '.fixture-out/hazards/index.html',
  '.fixture-out/feedback/index.html',
  '.fixture-out/about/index.html',
];

// ponytail: static regex smoke test of the exported pages; use a DOM-based checker when pages multiply.
for (const page of pages) {
  test(`${page} passes an accessibility smoke check`, () => {
    const html = readFileSync(new URL(`../${page}`, import.meta.url), 'utf8').replace(
      /<script\b[^>]*>[\s\S]*?<\/script>/g,
      '',
    );
    assert.match(html, /<html[^>]*\slang="[^"]+"/);
    assert.match(html, /<title>[^<]*[^<\s][^<]*<\/title>/);
    assert.match(html, /<meta[^>]*name="viewport"/);
    assert.equal(html.match(/<h1[\s>]/g)?.length, 1);
    assert.match(html, /<main[\s>]/);
    assert.match(html, /<a[^>]*href="#main"/);
    assert.match(html, /\sid="main"/);
    for (const [img] of html.matchAll(/<img\b[^>]*>/g)) assert.match(img, /\salt=/);
    const controls = html.match(/<(input|select|textarea)\b/g) ?? [];
    const labelled = html.match(/<label\b[^>]*>(?:(?!<\/label>)[\s\S])*?<(input|select|textarea)\b/g) ?? [];
    assert.equal(labelled.length, controls.length);
  });
}

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');

test('the map canvas keeps its focus ring inside the viewport', () => {
  assert.match(css, /\.maplibregl-canvas:focus-visible\s*\{\s*outline-offset: -0\.75rem;/);
  assert.doesNotMatch(css, /\.stage canvas:focus-visible/);
});

test('a focused control in a card scrolls clear of the chapter bar', () => {
  assert.match(css, /\.card :is\(a, button, summary, \[tabindex\]\)\s*\{\s*scroll-margin-top: 4rem;/);
});
