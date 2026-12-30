'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import { en } from '../lib/strings.ts';
import { SiteSearch } from './site-search.tsx';

// Every page, for both layouts. The map is a direct link before the groups.
const GROUPS = {
  money: ['budget', 'infrastructure', 'agriculture'],
  places: ['places', 'culture', 'transport'],
  hazards: ['hazards'],
  about: ['data', 'about', 'feedback'],
} as const;

type Group = keyof typeof GROUPS;
const groups = Object.entries(GROUPS) as [Group, (typeof GROUPS)[Group]][];

export function Header(): ReactElement {
  const path = usePathname();
  const bar = useRef<HTMLUListElement>(null);
  const current = (key: string): boolean => path.startsWith(`/${key}`);
  const anchor = (key: keyof typeof en.nav, className?: string): ReactElement => (
    <Link
      href={`/${key}/`}
      className={className}
      aria-current={current(key) ? 'page' : undefined}
      prefetch={false}
    >
      {en.nav[key]}
    </Link>
  );
  const link = (key: keyof typeof en.nav): ReactElement => <li key={key}>{anchor(key)}</li>;

  // Escape and a click elsewhere close the open dropdown.
  useEffect(() => {
    const close = (event: Event): void => {
      const open = bar.current?.querySelector<HTMLDetailsElement>('details[open]');
      if (!open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== 'Escape') return;
        if (open.contains(document.activeElement)) open.querySelector('summary')?.focus();
      } else if (open.contains(event.target as Node)) return;
      open.open = false;
    };
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', close);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('pointerdown', close);
    };
  }, []);

  return (
    <header className="site-header">
      <nav aria-label={en.navLabel}>
        <Link href="/" className="brand" prefetch={false}>
          <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
            <path fill="#ff4d00" d="M3 27 8 14l5 13z" />
            <path fill="#f9b866" d="M11 27 16 4l5 23z" />
            <path fill="#f58900" d="M19 27 24 10l5 17z" />
          </svg>
          <span>BetterIloilo</span>
        </Link>
        {/* key: a new page gets new, closed dropdowns */}
        <ul className="nav-main" key={path} ref={bar}>
          {link('map')}
          {groups.map(([group, keys]) => (
            <li key={group}>
              <details name="nav">
                <summary aria-current={keys.some(current) ? 'true' : undefined}>{en.navGroups[group]}</summary>
                <ul>{keys.map(link)}</ul>
              </details>
            </li>
          ))}
        </ul>
      </nav>
      <SiteSearch />
      <nav className="nav-menu" aria-label={en.menu}>
        {anchor('map', 'nav-map')}
        <button type="button" popoverTarget="site-menu" className="menu-button">
          {en.menu}
        </button>
        {/* key: a new page gets a new, closed menu */}
        <div id="site-menu" popover="auto" key={path}>
          {groups.map(([group, keys]) => (
            <div key={group}>
              <p id={`menu-${group}`}>{en.navGroups[group]}</p>
              <ul aria-labelledby={`menu-${group}`}>{keys.map(link)}</ul>
            </div>
          ))}
        </div>
      </nav>
    </header>
  );
}
