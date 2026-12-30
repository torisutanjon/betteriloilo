import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
const css = read('../app/globals.css');

test('the wide map gives the way back to results its height', () => {
  assert.match(
    css,
    /@media \(min-width: 900px\) \{\s*#main:has\(> \.back-to-results\) \.atlas \{\s*height: calc\(100svh - var\(--header\) - 2\.75rem\);/,
  );
});

test('the search page starts its footer below the fold, so arriving results do not move it', () => {
  assert.match(read('../app/search/page.tsx'), /<main className="search-page">/);
  assert.match(css, /\.search-page \{\s*align-content: start;\s*min-height: calc\(100svh - var\(--header\)\);\s*\}/);
});

test('a narrow map holds the panel space only until the panel mounts, and only with scripts', () => {
  assert.match(
    css,
    /@media \(max-width: 899px\) and \(scripting: enabled\) \{\s*\.atlas\[data-panel='false'\] \{\s*min-height: 100svh;/,
  );
});
