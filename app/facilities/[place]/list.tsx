'use client';

import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { matches } from '../../../lib/catalog.ts';
import { en } from '../../../lib/strings.ts';
import { Pager, usePaged } from '../../pager.tsx';

export type Row = { osmId: string; name: string; kind: string; approximate: boolean };

export function FacilityList({ rows }: { rows: Row[] }): ReactElement {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const found = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!kind || r.kind === kind) &&
          matches({ id: r.osmId, text: `${r.name} ${r.kind}`, downloadable: false }, query.trim(), 'all'),
      ),
    [rows, query, kind],
  );
  const { shown, page, pages, go } = usePaged(found);
  // Rows are hidden, not removed, so the exported HTML holds every record.
  const visible = new Set(shown);
  const t = en.facilities;
  return (
    <>
      <search>
        <label>
          {t.kind}
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">{t.allKinds}</option>
            {[...new Set(rows.map((r) => r.kind))].toSorted().map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.search} <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </search>
      <noscript>
        <p>{t.noScript}</p>
      </noscript>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a paragraph status line */}
      <p role="status">{t.results(found.length, rows.length)}</p>
      <ul>
        {rows.map((r) => (
          <li key={r.osmId} hidden={!visible.has(r)}>
            <a href={`https://www.openstreetmap.org/${r.osmId}`}>{r.name}</a>, {r.kind}
            {r.approximate && ` (${t.approximate})`}
          </li>
        ))}
      </ul>
      <Pager page={page} pages={pages} go={go} />
    </>
  );
}
