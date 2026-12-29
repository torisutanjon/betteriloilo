'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import type { ReactElement } from 'react';
import { matches } from '../../lib/catalog.ts';
import { en } from '../../lib/strings.ts';

const MAX = 50;

export function Search({ areas }: { areas: { psgc: string; name: string; detail: string }[] }): ReactElement {
  // The header search sends the query here; a static page only reads it in the browser.
  const asked = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get('q') ?? '',
    () => '',
  );
  const [typed, setQuery] = useState<string | null>(null);
  const query = typed ?? asked;
  const found = query.trim()
    ? areas.filter((a) =>
        matches({ id: a.psgc, text: `${a.name} ${a.detail} ${a.psgc}`, downloadable: false }, query.trim(), 'all'),
      )
    : [];
  return (
    <>
      <search>
        <label>
          {en.search} <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </search>
      <noscript>
        <p>{en.noScript}</p>
      </noscript>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a paragraph status line */}
      <p role="status">{query.trim() ? en.results(Math.min(found.length, MAX), found.length) : ''}</p>
      {found.length > 0 && (
        <ul>
          {found.slice(0, MAX).map((a) => (
            <li key={a.psgc}>
              <Link href={`/places/${a.psgc}/`} prefetch={false}>
                {a.name}
              </Link>{' '}
              ({a.detail})
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
