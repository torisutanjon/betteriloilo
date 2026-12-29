'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactElement } from 'react';
import { en } from '../lib/strings.ts';
import { SiteSearch } from './site-search.tsx';

const MAIN = ['map', 'budget', 'places', 'infrastructure'] as const;
const GROUPS = {
  explore: ['map', 'places'],
  money: ['budget', 'infrastructure', 'agriculture'],
  ground: ['culture', 'transport', 'hazards'],
  project: ['data', 'about', 'feedback'],
} as const;

export function Header(): ReactElement {
  const path = usePathname();
  const link = (key: keyof typeof en.nav): ReactElement => (
    <li key={key}>
      <Link href={`/${key}/`} aria-current={path.startsWith(`/${key}`) ? 'page' : undefined}>
        {en.nav[key]}
      </Link>
    </li>
  );
  return (
    <header className="site-header">
      <nav aria-label={en.navLabel}>
        <Link href="/" className="brand">
          <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
            <path fill="#C9574F" d="M3 27 8 14l5 13z" />
            <path fill="#FFE08A" d="M11 27 16 4l5 23z" />
            <path fill="#F2A93B" d="M19 27 24 10l5 17z" />
          </svg>
          <span>BetterIloilo</span>
        </Link>
        <ul className="nav-main">{MAIN.map(link)}</ul>
      </nav>
      <SiteSearch />
      <nav aria-label={en.menu}>
        <button type="button" popoverTarget="site-menu" className="menu-button">
          {en.menu}
        </button>
        {/* key: a new page gets a new, closed menu */}
        <div id="site-menu" popover="auto" key={path}>
          {Object.entries(GROUPS).map(([group, keys]) => (
            <div key={group}>
              <p id={`menu-${group}`}>{en.navGroups[group as keyof typeof GROUPS]}</p>
              <ul aria-labelledby={`menu-${group}`}>{keys.map(link)}</ul>
            </div>
          ))}
        </div>
      </nav>
    </header>
  );
}
