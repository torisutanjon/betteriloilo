'use client';

import Form from 'next/form';
import Link from 'next/link';
import { useRef, useState } from 'react';
import type { FocusEvent, FormEvent, KeyboardEvent, ReactElement } from 'react';
import { find, OPEN, pages, toEntries } from '../lib/search.ts';
import type { Entry, Place } from '../lib/search.ts';
import { en } from '../lib/strings.ts';

const LIMIT = 8;
let loading: Promise<Entry[]> | null = null;

function load(): Promise<Entry[]> {
  loading ??= fetch('/search.json')
    .then(async (response) => {
      if (!response.ok) throw new Error('the place list did not load');
      return toEntries((await response.json()) as Place[]);
    })
    .catch((error: unknown) => {
      // The next focus asks again.
      loading = null;
      throw error;
    });
  return loading;
}

export function SiteSearch(): ReactElement {
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Entry[] | 'failed' | null>(null);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLElement>(null);
  const t = en.siteSearch;
  const found = find([...pages, ...(Array.isArray(places) ? places : [])], query);

  // True when the page shown took the place itself, so no navigation is needed.
  const take = (entry: Entry): boolean => {
    const taken =
      entry.open !== undefined &&
      !window.dispatchEvent(new CustomEvent(OPEN, { cancelable: true, detail: entry.open }));
    if (taken) box.current?.querySelector('input')?.focus();
    setOpen(false);
    setQuery('');
    return taken;
  };

  const focus = (): void => {
    setOpen(true);
    load().then(setPlaces, () => setPlaces('failed'));
  };

  const keys = (event: KeyboardEvent): void => {
    const input = box.current?.querySelector('input');
    if (event.key === 'Escape') {
      if (!open || !query.trim()) return;
      // A search input also clears itself on Escape; the first press only closes the list.
      event.preventDefault();
      input?.focus();
      setOpen(false);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const stops = [...(box.current?.querySelectorAll<HTMLElement>('input, .site-results a') ?? [])];
    const next = stops[stops.indexOf(event.target as HTMLElement) + (event.key === 'ArrowDown' ? 1 : -1)];
    event.preventDefault();
    setOpen(true);
    next?.focus();
  };

  const blur = (event: FocusEvent): void => {
    if (!box.current?.contains(event.relatedTarget)) setOpen(false);
  };

  // The text stays, so the box shows what the results page is for.
  const submit = (event: FormEvent): void => {
    if (!query.trim()) event.preventDefault();
    else setOpen(false);
  };

  return (
    // The keys come from the input and the links inside.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <search className="site-search" ref={box} onKeyDown={keys} onBlur={blur}>
      <Form action="/search/" prefetch={false} onSubmit={submit}>
        <label>
          <span className="hidden-text">{t.label}</span>
          <input
            type="search"
            name="q"
            autoComplete="off"
            placeholder={t.placeholder}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={focus}
          />
        </label>
        {open && query.trim() && (
          // Safari does not focus links, and the blur would close the list first.
          // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
          <div className="site-results" onMouseDown={(event) => event.preventDefault()}>
            <ul>
              {found.slice(0, LIMIT).map((entry) => (
                <li key={entry.href}>
                  <Link
                    href={entry.href}
                    prefetch={false}
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                      if (take(entry)) event.preventDefault();
                    }}
                  >
                    <strong>{entry.name}</strong> <span>{entry.detail}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {found.length === 0 && places !== null && places !== 'failed' && <p>{t.none(query.trim())}</p>}
            {places === 'failed' && (
              <p>
                {t.failed} <Link href="/places/" prefetch={false}>{en.homePlaces}</Link>
              </p>
            )}
            <button type="submit">{t.all(query.trim())}</button>
          </div>
        )}
        {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a paragraph status line */}
        <p role="status" className="hidden-text">
          {query.trim() ? t.results(found.length) : ''}
        </p>
      </Form>
    </search>
  );
}
