// Real counts as horizontal bars, drawn without a library. Every number is also written out.
import Link from 'next/link';
import type { ReactElement } from 'react';
import { en } from '../lib/strings.ts';

export type Bar = { label: string; value: number; text: string; href?: string; colour?: string };

type Props = { caption: string; rows: Bar[]; limit?: number; max?: number };

export function Bars({ caption, rows, limit = 10, max }: Props): ReactElement | null {
  if (rows.length === 0) return null;
  // Linear, never log. The caller sorts.
  const largest = max ?? Math.max(...rows.map((r) => r.value));
  const list = (part: Bar[]): ReactElement => (
    <ul>
      {part.map((r, i) => (
        // Two records may share a title.
        <li key={`${i} ${r.label}`}>
          {r.href ? (
            <Link href={r.href} prefetch={false}>
              {r.label}
            </Link>
          ) : (
            r.label
          )}
          : {r.text}
          <span className="bar" aria-hidden="true">
            <span style={{ width: `${largest > 0 ? (r.value / largest) * 100 : 0}%`, background: r.colour }} />
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <figure className="bars">
      <figcaption>{caption}</figcaption>
      {list(rows.slice(0, limit))}
      {rows.length > limit && (
        <details>
          <summary>{en.atlas.rest(rows.length - limit)}</summary>
          {list(rows.slice(limit))}
        </details>
      )}
    </figure>
  );
}
