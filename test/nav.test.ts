import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const header = (path: string): string => {
  const html = readFileSync(new URL(`../.fixture-out/${path}`, import.meta.url), 'utf8');
  return /<header\b[\s\S]*?<\/header>/.exec(html)?.[0] ?? '';
};
const hrefs = (html: string): string[] => [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
const groups = [
  '/budget/', '/infrastructure/', '/agriculture/',
  '/places/', '/facilities/', '/culture/', '/transport/',
  '/hazards/', '/earthquakes/', '/typhoons/',
  '/data/', '/about/', '/feedback/',
];

test('the desktop bar has the map link, then one dropdown per group', () => {
  const html = header('index.html');
  const bar = /<ul class="nav-main">[\s\S]*?<\/nav>/.exec(html)?.[0] ?? '';
  assert.deepEqual(hrefs(bar), ['/map/', ...groups]);
  assert.equal(bar.match(/<details name="nav"/g)?.length, 4);
  assert.deepEqual(
    [...bar.matchAll(/<summary[^>]*>([^<]*)<\/summary>/g)].map((m) => m[1]),
    ['Money', 'Places', 'Hazards', 'About'],
  );
});

test('phones get the map link beside a menu of the same groups', () => {
  const menu = /<nav class="nav-menu"[\s\S]*?<\/nav>/.exec(header('index.html'))?.[0] ?? '';
  assert.match(menu, /href="\/map\/"[^>]*>Map<\/a><button[^>]*popoverTarget="site-menu"/i);
  assert.deepEqual(hrefs(menu), ['/map/', ...groups]);
});

test('the group holding the current page is marked', () => {
  const marked = [...header('culture/index.html').matchAll(/<summary aria-current="true">([^<]*)</g)];
  assert.deepEqual(marked.map((m) => m[1]), ['Places']);
});
