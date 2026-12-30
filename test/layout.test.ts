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
