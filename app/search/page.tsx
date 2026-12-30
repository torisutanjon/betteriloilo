import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import type { ReactElement } from 'react';
import { en } from '../../lib/strings.ts';
import { Results } from './results.tsx';

export const metadata: Metadata = { title: 'Search - BetterIloilo' };

export default function SearchPage(): ReactElement {
  return (
    <main className="search-page">
      <h1>{en.searchPage.title}</h1>
      <noscript>
        <p>
          {en.searchPage.noScript} <Link href="/places/" prefetch={false}>{en.homePlaces}</Link>
        </p>
      </noscript>
      <Suspense fallback={null}>
        <Results />
      </Suspense>
    </main>
  );
}
