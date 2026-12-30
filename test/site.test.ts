import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

test('the exported homepage is readable without JavaScript', () => {
  const html = readFileSync(new URL('../out/index.html', import.meta.url), 'utf8');
  assert.match(html, /<html[^>]*lang="en"/);
  assert.match(html, /<h1[^>]*>BetterIloilo<\/h1>/);
  assert.match(html, /not an official government website/i);
  assert.match(html, /not endorsed by BetterGov/i);
});

test('the homepage links to the data catalog', () => {
  const html = readFileSync(new URL('../out/index.html', import.meta.url), 'utf8');
  assert.match(html, /<a[^>]*href="\/data\/"/);
  assert.doesNotMatch(html, /no data published/i);
});

// A local build with data/ present shows that release instead.
const withData = existsSync(new URL('../out/data/release.json', import.meta.url));

test('a build without data says so and keeps the 404 page', { skip: withData }, () => {
  for (const page of ['index.html', 'data/index.html', 'places/index.html', 'map/index.html', 'budget/index.html', 'budget/none/index.html', 'infrastructure/index.html', 'infrastructure/none/index.html', 'agriculture/index.html', 'culture/index.html', 'facilities/index.html', 'facilities/none/index.html', 'transport/index.html', 'hazards/index.html', 'earthquakes/index.html', 'typhoons/index.html']) {
    const html = readFileSync(new URL(`../out/${page}`, import.meta.url), 'utf8');
    assert.match(html, /No data release is included in this build\./, page);
  }
  assert.ok(readFileSync(new URL('../out/404.html', import.meta.url), 'utf8'));
});

test('every page has a content security policy that allows only its own scripts', () => {
  for (const page of ['index.html', 'map/index.html', 'hazards/index.html', '404.html', 'search/index.html']) {
    const html = readFileSync(new URL(`../out/${page}`, import.meta.url), 'utf8');
    const metas = [...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"\/>/g)];
    assert.equal(metas.length, 1, page);
    assert.ok(metas[0].index < html.indexOf('<script'), page);
    const policy = metas[0][1];
    const scriptSrc = policy.split('; ').find((d) => d.startsWith('script-src '))!;
    assert.doesNotMatch(scriptSrc, /unsafe-inline|unsafe-eval/, page);
    const inline = [...html.matchAll(/<script\b(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)];
    assert.ok(inline.length > 0, page);
    for (const [, code] of inline)
      assert.ok(scriptSrc.includes(`'sha256-${createHash('sha256').update(code).digest('base64')}'`), page);
  }
});
