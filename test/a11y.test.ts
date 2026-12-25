import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// ponytail: static regex smoke test of the homepage only; use a DOM-based checker when pages multiply.
test('the exported homepage passes an accessibility smoke check', () => {
  const html = readFileSync(new URL('../out/index.html', import.meta.url), 'utf8').replace(
    /<script\b[^>]*>[\s\S]*?<\/script>/g,
    '',
  );
  assert.match(html, /<html[^>]*\slang="[^"]+"/);
  assert.match(html, /<title>[^<]*[^<\s][^<]*<\/title>/);
  assert.match(html, /<meta[^>]*name="viewport"/);
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1);
  assert.match(html, /<main[\s>]/);
  for (const [img] of html.matchAll(/<img\b[^>]*>/g)) assert.match(img, /\salt=/);
});
