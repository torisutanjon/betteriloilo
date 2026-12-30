import Link from 'next/link';
import type { ReactElement } from 'react';
import { en } from '../lib/strings.ts';

export default function NotFound(): ReactElement {
  return (
    <main>
      <h1>{en.notFound.title}</h1>
      <p>
        <Link href="/" prefetch={false}>{en.notFound.home}</Link>
      </p>
    </main>
  );
}
