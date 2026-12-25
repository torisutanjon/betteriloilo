'use client';

import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { matches } from '../../lib/catalog.ts';
import type { Item, Only } from '../../lib/catalog.ts';

export function Filter({ items }: { items: (Item & { card: ReactNode })[] }): ReactElement {
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState<Only>('all');
  const shown = items.map((item) => ({ ...item, show: matches(item, query, only) }));
  return (
    <>
      <search>
        <label>
          Search <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>{' '}
        <label>
          Downloads{' '}
          <select value={only} onChange={(e) => setOnly(e.target.value as Only)}>
            <option value="all">All datasets</option>
            <option value="yes">Downloadable</option>
            <option value="no">Not downloadable</option>
          </select>
        </label>
      </search>
      <noscript>
        <p>Search and filtering are off without JavaScript. All datasets are listed below.</p>
      </noscript>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a paragraph status line */}
      <p role="status">{`Showing ${shown.filter((i) => i.show).length} of ${items.length} datasets`}</p>
      <ul>
        {shown.map(({ id, card, show }) => (
          <li key={id} hidden={!show}>
            {card}
          </li>
        ))}
      </ul>
    </>
  );
}
