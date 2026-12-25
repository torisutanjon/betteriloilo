import Link from 'next/link';
import type { ReactElement } from 'react';

export default function Home(): ReactElement {
  return (
    <main>
      <h1>BetterIloilo</h1>
      <p>Making public data about Iloilo Province and Iloilo City easier to find and check.</p>
      <p>This site is in development.</p>
      <p>
        <Link href="/data/">Browse the data catalog and downloads</Link>
      </p>
      <p>This is not an official government website. It is not endorsed by BetterGov.</p>
    </main>
  );
}
