'use client';

import { useState, useSyncExternalStore } from 'react';
import type { ReactElement } from 'react';
import { paginate } from '../lib/search.ts';
import { en } from '../lib/strings.ts';

const never = (): (() => void) => () => {};

// `items` must keep its identity until the filter changes: a new list starts at page 1.
export function usePaged<T>(items: T[], size = 20): { shown: T[]; page: number; pages: number; go(page: number): void } {
  // False on the server and while hydrating, true from then on.
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const [at, setAt] = useState({ items, page: 1 });
  const now = paginate(items, String(at.items === items ? at.page : 1), size);
  const go = (page: number): void => setAt({ items, page });
  // The server and the first render keep the whole list, so it reads without JavaScript.
  return mounted ? { shown: now.items, page: now.page, pages: now.pages, go } : { shown: items, page: 1, pages: 1, go };
}

export function Pager({ page, pages, go }: { page: number; pages: number; go(page: number): void }): ReactElement | null {
  if (pages < 2) return null;
  const t = en.searchPage;
  // aria-disabled, not disabled: the button keeps the focus at either end.
  const step = (label: string, to: number): ReactElement => (
    <button type="button" aria-disabled={to < 1 || to > pages} onClick={() => to >= 1 && to <= pages && go(to)}>
      {label}
    </button>
  );
  return (
    <div className="pager">
      {step(t.previous, page - 1)}
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a status line */}
      <span role="status">{t.page(page, pages)}</span>
      {step(t.next, page + 1)}
    </div>
  );
}
