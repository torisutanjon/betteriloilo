'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import type { ReactElement } from 'react';
import { day } from '../../lib/format.ts';
import { kmToTrack, RADIUS_KM } from '../../lib/region.ts';
import { en } from '../../lib/strings.ts';
import { Pager, usePaged } from '../pager.tsx';
import { project, RegionMap } from '../region-map.tsx';
import type { Frame, Town } from '../region-map.tsx';
import type { Storm } from './read.ts';

const year = (time: string): number => Number(day(time).slice(0, 4));

// `storms` come oldest first; the result is newest first.
export function shown(
  storms: Storm[],
  { town, until }: { town: { at: [number, number] } | undefined; until: number },
): Storm[] {
  return storms
    .filter((s) => year(s.date) <= until && (!town || kmToTrack(town.at, s.line) <= RADIUS_KM))
    .toReversed();
}

export function Storms({ storms, towns, frame }: { storms: Storm[]; towns: Town[]; frame: Frame }): ReactElement {
  // A static page only reads the query in the browser.
  const asked = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get('place') ?? '',
    () => '',
  );
  const [picked, setPicked] = useState<string | null>(null);
  const town = towns.find((t) => t.psgc === (picked ?? asked));
  const first = year(storms[0].date);
  const last = year(storms[storms.length - 1].date);
  const [until, setUntil] = useState(last);
  const found = useMemo(() => shown(storms, { town, until }), [storms, town, until]);
  const { shown: rows, page, pages, go } = usePaged(found);
  const t = en.typhoons;
  return (
    <>
      <search>
        <label>
          {t.place}
          <select value={town?.psgc ?? ''} onChange={(e) => setPicked(e.target.value)}>
            <option value="">{t.everywhere}</option>
            {towns.map((o) => (
              <option key={o.psgc} value={o.psgc}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.until(String(until))}
          <input type="range" min={first} max={last} value={until} onChange={(e) => setUntil(Number(e.target.value))} />
        </label>
      </search>
      <noscript>
        <p>{t.noScript}</p>
      </noscript>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a paragraph status line */}
      <p role="status">
        {t.count(found.length)}
        {town && `. ${t.ring(town.name)}`}
      </p>
      <RegionMap frame={frame} towns={towns} chosen={town} page="/typhoons/" onSelect={setPicked}>
        {found.map((s) => (
          <polyline
            key={s.sid}
            className="track"
            points={s.line.map((at) => project(frame, at).map((n) => n.toFixed(1)).join()).join(' ')}
          />
        ))}
      </RegionMap>
      {/* A scrollable region must be reachable by keyboard. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <section className="scroll" aria-label={t.table} tabIndex={0}>
        <table>
          <caption>{t.table}</caption>
          <thead>
            <tr>
              {[t.date, t.name, t.wind, ...(town ? [t.distance] : [])].map((heading) => (
                <th key={heading} scope="col">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.sid}>
                <th scope="row">{day(s.date)}</th>
                <td>{t.named(s.name)}</td>
                <td>{t.speed(s.wind)}</td>
                {town && <td>{t.km(kmToTrack(town.at, s.line))}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <Pager page={page} pages={pages} go={go} />
    </>
  );
}
