'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { pages, paginate, PER_PAGE, placeTopics, rank, rememberResults, searchHref } from '../../lib/search.ts';
import type { Place, Topic } from '../../lib/search.ts';
import { en } from '../../lib/strings.ts';

let loading: Promise<Topic[]> | null = null;

async function read<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error('the search list did not load');
  return (await response.json()) as T;
}

function load(): Promise<Topic[]> {
  loading ??= Promise.all([read<Topic[]>('/topics.json'), read<Place[]>('/search.json')])
    .then(([topics, places]) => [...topics, ...placeTopics(places)])
    .catch((error: unknown) => {
      // The next visit asks again.
      loading = null;
      throw error;
    });
  return loading;
}

export function Results(): ReactElement {
  const params = useSearchParams();
  const q = (params.get('q') ?? '').trim();
  const page = params.get('page');
  const [topics, setTopics] = useState<Topic[] | 'failed' | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const t = en.searchPage;

  useEffect(() => {
    load().then(setTopics, () => setTopics('failed'));
  }, []);

  const ranked = Array.isArray(topics) ? rank(topics, q) : [];
  const shown = paginate(ranked, page);
  const loaded = topics !== null;

  useEffect(() => {
    if (q && loaded) heading.current?.focus({ preventScroll: true });
  }, [q, shown.page, loaded]);

  if (!q) return <p>{t.prompt}</p>;

  const status =
    topics === null
      ? t.loading
      : topics === 'failed'
        ? t.failed
        : ranked.length === 0
          ? t.none(q)
          : t.count(ranked.length, shown.page, shown.pages);

  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {t.heading(q)}
      </h2>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a paragraph status line */}
      <p role="status">{status}</p>
      {shown.items.length > 0 && (
        <ol className="found" start={(shown.page - 1) * PER_PAGE + 1}>
          {shown.items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                prefetch={false}
                onClick={() => rememberResults(item.href, searchHref(q, shown.page))}
              >
                {item.name}
              </Link>
              <p>{item.detail}</p>
            </li>
          ))}
        </ol>
      )}
      {(topics === 'failed' || (loaded && ranked.length === 0)) && (
        <ul className="found">
          {pages.map((entry) => (
            <li key={entry.href}>
              <Link href={entry.href} prefetch={false}>
                {entry.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {shown.pages > 1 && (
        <nav aria-label={t.pagesLabel} className="pager">
          {shown.page > 1 && (
            <Link href={searchHref(q, shown.page - 1)} prefetch={false}>
              {t.previous}
            </Link>
          )}
          <span>{t.page(shown.page, shown.pages)}</span>
          {shown.page < shown.pages && (
            <Link href={searchHref(q, shown.page + 1)} prefetch={false}>
              {t.next}
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
