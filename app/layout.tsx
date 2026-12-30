import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import Link from 'next/link';
import type { ReactElement, ReactNode } from 'react';
import { en } from '../lib/strings.ts';
import './globals.css';
import { BackToResults } from './back-to-results.tsx';
import { Header } from './header.tsx';

// Downloaded at build and served by us.
const archivo = Archivo({ subsets: ['latin', 'latin-ext'], variable: '--display' });

export const metadata: Metadata = {
  title: 'BetterIloilo',
  description: 'An independent civic data project for Iloilo Province and Iloilo City.',
};

export default function RootLayout({ children }: { children: ReactNode }): ReactElement {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        <a className="skip" href="#main">
          {en.skip}
        </a>
        <Header />
        <div id="main" tabIndex={-1}>
          <BackToResults />
          {children}
        </div>
        <footer className="site-footer">
          <p>{en.aboutPage.independence[1]}</p>
          <ul>
            {(['data', 'about', 'feedback'] as const).map((key) => (
              <li key={key}>
                <Link href={`/${key}/`} prefetch={false}>{en.nav[key]}</Link>
              </li>
            ))}
          </ul>
        </footer>
      </body>
    </html>
  );
}
