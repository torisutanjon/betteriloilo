import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { en } from '../../lib/strings.ts';

export const metadata: Metadata = { title: 'About - BetterIloilo' };

export default function About(): ReactElement {
  const t = en.aboutPage;
  return (
    <main>
      <h1>{t.title}</h1>
      {t.independence.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <h2>{t.scopeTitle}</h2>
      <p>{t.scope}</p>
      <h2>{t.methodTitle}</h2>
      <ul>
        {t.method.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <h2>{t.attributionTitle}</h2>
      <ul>
        {t.attribution.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p>{t.codeLicence}</p>
      <p>
        <Link href="/data/" prefetch={false}>{t.catalog}</Link>
      </p>
      <p>
        <Link href="/feedback/" prefetch={false}>{en.report}</Link>
      </p>
    </main>
  );
}
