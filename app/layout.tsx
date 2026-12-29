import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement, ReactNode } from 'react';
import { en } from '../lib/strings.ts';
import './globals.css';

export const metadata: Metadata = {
  title: 'BetterIloilo',
  description: 'An independent civic data project for Iloilo Province and Iloilo City.',
};

export default function RootLayout({ children }: { children: ReactNode }): ReactElement {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          {en.skip}
        </a>
        <nav aria-label={en.navLabel}>
          <ul>
            <li>
              <Link href="/">{en.nav.home}</Link>
            </li>
            <li>
              <Link href="/places/">{en.nav.places}</Link>
            </li>
            <li>
              <Link href="/map/">{en.nav.map}</Link>
            </li>
            <li>
              <Link href="/budget/">{en.nav.budget}</Link>
            </li>
            <li>
              <Link href="/infrastructure/">{en.nav.infrastructure}</Link>
            </li>
            <li>
              <Link href="/agriculture/">{en.nav.agriculture}</Link>
            </li>
            <li>
              <Link href="/culture/">{en.nav.culture}</Link>
            </li>
            <li>
              <Link href="/transport/">{en.nav.transport}</Link>
            </li>
            <li>
              <Link href="/hazards/">{en.nav.hazards}</Link>
            </li>
            <li>
              <Link href="/data/">{en.nav.data}</Link>
            </li>
            <li>
              <Link href="/about/">{en.nav.about}</Link>
            </li>
            <li>
              <Link href="/feedback/">{en.nav.feedback}</Link>
            </li>
          </ul>
        </nav>
        <div id="main" tabIndex={-1}>
          {children}
        </div>
      </body>
    </html>
  );
}
