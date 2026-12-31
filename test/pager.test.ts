import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import type { FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { paginate } from '../lib/search.ts';
import { load } from './render.ts';

type Module = typeof import('../app/pager.tsx');
const { Pager, usePaged } = await load<Module>('../app/pager.tsx');
const items = Array.from({ length: 45 }, (_, i) => i);
const pager = (page: number, pages: number): string =>
  renderToStaticMarkup(createElement(Pager as FunctionComponent<Parameters<typeof Pager>[0]>, { page, pages, go: () => {} }));

test('paginate takes a page size and clamps the page', () => {
  assert.deepEqual(paginate(items, '9', 20), { items: items.slice(40), page: 3, pages: 3 });
});

test('the server renders the whole list and no pager, for readers without JavaScript', () => {
  const List = (): string => {
    const { shown, page, pages } = usePaged(items);
    return `${shown.length} ${page} ${pages}`;
  };
  assert.equal(renderToStaticMarkup(createElement(List)), '45 1 1');
});

test('the pager is absent for one page', () => {
  assert.equal(pager(1, 1), '');
});

test('the pager says where it is and marks the end it is at', () => {
  const first = pager(1, 3);
  assert.match(first, /class="pager"/);
  assert.match(first, /<button type="button" aria-disabled="true">Previous<\/button>/);
  assert.match(first, />Page 1 of 3</);
  assert.match(first, /<button type="button" aria-disabled="false">Next<\/button>/);
  assert.match(pager(3, 3), /aria-disabled="true">Next</);
});
