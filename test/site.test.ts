import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('the exported homepage is readable without JavaScript', () => {
  const html = readFileSync(new URL('../out/index.html', import.meta.url), 'utf8');
  assert.match(html, /<html[^>]*lang="en"/);
  assert.match(html, /<h1[^>]*>BetterIloilo<\/h1>/);
  assert.match(html, /not an official government website/i);
  assert.match(html, /not endorsed by BetterGov/i);
});
