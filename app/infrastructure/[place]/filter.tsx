'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { matches } from '../../../lib/catalog.ts';
import { en } from '../../../lib/strings.ts';
import { Pager, usePaged } from '../../pager.tsx';

export type Cost = { label: string; text: string; url: string | null; merged: number };
export type Row = {
  id: string;
  title: string;
  agency: string;
  area: string;
  places: { name: string; href: string }[];
  costs: Cost[];
};

export function Projects({ rows }: { rows: Row[] }): ReactElement {
  const [query, setQuery] = useState('');
  const found = useMemo(
    () =>
      rows.filter((r) => {
        const text = [r.title, r.agency, r.area, ...r.places.map((p) => p.name)].join(' ');
        return matches({ id: r.id, text, downloadable: false }, query.trim(), 'all');
      }),
    [rows, query],
  );
  const { shown, page, pages, go } = usePaged(found);
  // Rows are hidden, not removed, so the exported HTML holds every record.
  const visible = new Set(shown);
  const table = useRef<HTMLElement>(null);
  const { infrastructure: t } = en;
  return (
    <>
      <search aria-label={t.filters}>
        <label>
          {t.search} <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </search>
      <noscript>
        <p>{t.noScript}</p>
      </noscript>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a paragraph status line */}
      <p role="status">{t.results(found.length, rows.length)}</p>
      {/* A scrollable region must be reachable by keyboard. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <section ref={table} className="scroll" aria-label={t.table} tabIndex={0}>
        <table>
          <thead>
            <tr>
              {[t.project, t.agency, t.places, t.costs].map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} hidden={!visible.has(r)}>
                <th scope="row">{r.title}</th>
                <td>{r.agency}</td>
                <td>
                  {r.places.length === 0 && t.notPlaced}
                  {r.places.map((p, n) => (
                    <span key={p.href}>
                      {n > 0 && ', '}
                      <Link href={p.href} prefetch={false}>
                        {p.name}
                      </Link>
                    </span>
                  ))}
                  <br />
                  <small>
                    {t.budgetArea(r.area)}
                    {r.places.length > 1 && ` ${t.shared(r.places.length)}`}
                  </small>
                </td>
                <td>
                  {r.costs.map((c) => (
                    <div key={c.label}>
                      {c.label}: {c.url ? <a href={c.url}>{c.text}</a> : c.text}
                      {c.merged > 1 && <small> ({en.budget.covers(c.merged)})</small>}
                    </div>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <Pager
        page={page}
        pages={pages}
        go={(to) => {
          go(to);
          table.current?.scrollTo(0, 0);
        }}
      />
    </>
  );
}
