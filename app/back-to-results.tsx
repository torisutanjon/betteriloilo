'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import type { ReactElement } from 'react';
import { resultsFor } from '../lib/search.ts';
import { en } from '../lib/strings.ts';

const subscribe = (): (() => void) => () => {};

export function BackToResults(): ReactElement | null {
  const path = usePathname();
  const to = useSyncExternalStore(
    subscribe,
    () => resultsFor(path),
    () => null,
  );
  if (to === null) return null;
  const q = new URLSearchParams(to.split('?')[1]).get('q') ?? '';
  return (
    <p className="back-to-results">
      <Link href={to} prefetch={false}>
        {en.searchPage.back(q)}
      </Link>
    </p>
  );
}
