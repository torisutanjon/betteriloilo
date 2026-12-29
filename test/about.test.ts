import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = (path: string): string =>
  readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');

test('the about page states scope, method, attribution and independence', () => {
  const page = html('out/about/index.html');
  assert.match(page, /Iloilo Province and the City of Iloilo/);
  assert.match(page, /Guimaras is not included/);
  assert.match(page, /versioned static releases/);
  for (const credit of ['NAMRIA', 'BetterGov.ph Budget API', 'National Irrigation Administration', 'OpenStreetMap contributors', 'Project NOAH']) {
    assert.ok(page.includes(credit), credit);
  }
  assert.match(page, /independent civic project/);
  assert.match(page, /not an official government website/);
  assert.match(page, /not endorsed by BetterGov or by any government/);
});

test('the navigation links the about page', () => {
  assert.match(html('out/index.html'), /<nav[\s\S]*href="\/about\/"[\s\S]*<\/nav>/);
});
