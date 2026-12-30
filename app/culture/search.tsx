'use client';

import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { matches } from '../../lib/catalog.ts';
import { en } from '../../lib/strings.ts';
import { Pager, usePaged } from '../pager.tsx';

export type Group = {
  area: string;
  places: { osmId: string; name: string; kind: string; approximate: boolean }[];
};

export function Search({ groups }: { groups: Group[] }): ReactElement {
  const t = en.culture;
  const [query, setQuery] = useState('');
  const found = useMemo(
    () =>
      groups
        .map(({ area, places }) => ({
          area,
          places: places.filter((p) =>
            matches({ id: p.osmId, text: `${p.name} ${p.kind} ${area}`, downloadable: false }, query.trim(), 'all'),
          ),
        }))
        .filter((g) => g.places.length > 0),
    [groups, query],
  );
  const all = useMemo(() => found.flatMap((g) => g.places), [found]);
  const { shown, page, pages, go } = usePaged(all);
  const onPage = new Set(shown);
  const paged = found
    .map(({ area, places }) => ({ area, places: places.filter((p) => onPage.has(p)) }))
    .filter((g) => g.places.length > 0);
  const count = (of: Group[]): number => of.reduce((sum, g) => sum + g.places.length, 0);
  return (
    <>
      <search>
        <label>
          {t.search} <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </search>
      <noscript>
        <p>{t.noScript}</p>
      </noscript>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a paragraph status line */}
      <p role="status">{t.results(count(found), count(groups))}</p>
      {paged.map(({ area, places }) => (
        <section key={area}>
          <h2>{area}</h2>
          <ul>
            {places.map((p) => (
              <li key={p.osmId}>
                <a href={`https://www.openstreetmap.org/${p.osmId}`}>{p.name}</a> ({p.kind}
                {p.approximate && `, ${t.approximate}`})
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Pager page={page} pages={pages} go={go} />
    </>
  );
}
