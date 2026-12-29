'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { matches } from '../../../lib/catalog.ts';
import { en } from '../../../lib/strings.ts';

export type AreaKey = keyof typeof en.budget.areas;
// Text, and the source link if there is one.
export type Cell = [string, string | null];
export type Row = {
  id: string;
  title: string;
  area: AreaKey;
  agency: string;
  office: string | null;
  merged: number;
  expenseClass: string | null;
  cells: Cell[];
};

export function Lines({ year, stages, rows }: { year: string; stages: string[]; rows: Row[] }): ReactElement {
  const [area, setArea] = useState<AreaKey | 'all'>('all');
  const [query, setQuery] = useState('');
  // Rows are hidden, not removed, so the exported HTML holds every line.
  // Deferred and memoised so that the control paints before 1,000+ rows update.
  const deferredArea = useDeferredValue(area);
  const deferredQuery = useDeferredValue(query);
  const shown = useMemo(
    () =>
      rows.map(
        (r) =>
          (deferredArea === 'all' || r.area === deferredArea) &&
          matches(
            { id: r.id, text: `${r.title} ${r.agency} ${r.office ?? ''}`, downloadable: false },
            deferredQuery.trim(),
            'all',
          ),
      ),
    [rows, deferredArea, deferredQuery],
  );
  const body = useMemo(
    () =>
      rows.map((r, i) => (
        <tr key={r.id} hidden={!shown[i]}>
          <th scope="row">
            {r.title}
            {r.merged > 1 && <small> ({en.budget.covers(r.merged)})</small>}
            {r.expenseClass && (
              <>
                <br />
                <small>{en.budget.expenseClass(r.expenseClass)}</small>
              </>
            )}
          </th>
          <td>{en.budget.areas[r.area]}</td>
          <td>{[r.agency, r.office].filter(Boolean).join(', ')}</td>
          {r.cells.map(([text, url], stage) => (
            <td key={stages[stage]}>{url ? <a href={url}>{text}</a> : text}</td>
          ))}
        </tr>
      )),
    [rows, stages, shown],
  );
  return (
    <>
      <search aria-label={en.budget.filters}>
        <label>
          {en.budget.area}{' '}
          <select value={area} onChange={(e) => setArea(e.target.value as AreaKey | 'all')}>
            <option value="all">{en.budget.allAreas}</option>
            {Object.entries(en.budget.areas).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>{' '}
        <label>
          {en.budget.search} <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </search>
      <noscript>
        <p>{en.budget.noScript}</p>
      </noscript>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a paragraph status line */}
      <p role="status">{en.budget.results(shown.filter(Boolean).length, rows.length)}</p>
      {/* A scrollable region must be reachable by keyboard. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <section className="scroll" aria-label={en.budget.table(year)} tabIndex={0}>
        <table>
          <thead>
            <tr>
              {[en.budget.item, en.budget.area, en.budget.agency, ...stages].map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{body}</tbody>
        </table>
      </section>
    </>
  );
}
