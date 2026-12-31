'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import type { ReactElement } from 'react';
import { day } from '../../lib/format.ts';
import { km, RADIUS_KM } from '../../lib/region.ts';
import { en } from '../../lib/strings.ts';
import type { Quake } from '../../pipeline/adapters/earthquakes.ts';
import { Pager, usePaged } from '../pager.tsx';
import { project, RegionMap } from '../region-map.tsx';
import type { Frame, Town } from '../region-map.tsx';

export type Event = Quake & { at: [number, number] };

const eventPage = (id: string): string => `https://earthquake.usgs.gov/earthquakes/eventpage/${id}`;
const year = (time: string): number => Number(day(time).slice(0, 4));

// `events` come oldest first; the result is newest first.
export function shown(
  events: Event[],
  { town, until, min }: { town: { at: [number, number] } | undefined; until: number; min: number },
): Event[] {
  return events
    .filter((e) => e.mag >= min && year(e.time) <= until && (!town || km(town.at, e.at) <= RADIUS_KM))
    .toReversed();
}

export function Quakes({ events, towns, frame }: { events: Event[]; towns: Town[]; frame: Frame }): ReactElement {
  // A static page only reads the query in the browser.
  const asked = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get('place') ?? '',
    () => '',
  );
  const [picked, setPicked] = useState<string | null>(null);
  const town = towns.find((t) => t.psgc === (picked ?? asked));
  const first = year(events[0].time);
  const last = year(events[events.length - 1].time);
  const [until, setUntil] = useState(last);
  const [min, setMin] = useState(5);
  const found = useMemo(() => shown(events, { town, until, min }), [events, town, until, min]);
  const { shown: rows, page, pages, go } = usePaged(found);
  const t = en.earthquakes;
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
        <label>
          {t.min}
          <select value={min} onChange={(e) => setMin(Number(e.target.value))}>
            {[4.5, 5, 6, 7].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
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
      <RegionMap frame={frame} towns={towns} chosen={town} page="/earthquakes/" onSelect={setPicked}>
        {found.map((e) => {
          const [cx, cy] = project(frame, e.at);
          return (
            // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- hidden with the drawing; the table links it
            <a key={e.id} href={eventPage(e.id)} tabIndex={-1}>
              <circle className="quake" cx={cx} cy={cy} r={Math.round(30 * 2 ** (e.mag - 4)) / 10}>
                <title>{`M${e.mag}, ${day(e.time)}`}</title>
              </circle>
            </a>
          );
        })}
      </RegionMap>
      {/* A scrollable region must be reachable by keyboard. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <section className="scroll" aria-label={t.table} tabIndex={0}>
        <table>
          <caption>{t.table}</caption>
          <thead>
            <tr>
              {[t.date, t.magnitude, t.depth, t.where, t.catalogue, ...(town ? [t.distance] : [])].map((heading) => (
                <th key={heading} scope="col">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}>
                <th scope="row">
                  <a href={eventPage(e.id)}>{day(e.time)}</a>
                </th>
                <td>{`${e.mag} ${e.magType}, ${t.error(e.magError)}`}</td>
                <td>{t.km(e.depth)}</td>
                <td>{e.place}</td>
                <td>{e.catalogue}</td>
                {town && <td>{t.km(km(town.at, e.at))}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <Pager page={page} pages={pages} go={go} />
    </>
  );
}
