import Link from 'next/link';
import type { ReactElement } from 'react';
import type { enactedCounts, lineCounts } from '../lib/infrastructure.ts';
import { mapPaths } from '../lib/places.ts';
import type { Places } from '../lib/places.ts';
import type { Release } from '../lib/schemas.ts';
import { CLASSES, colorOf, resolveScenes } from '../lib/story.ts';
import { en } from '../lib/strings.ts';
import { Bars } from './bars.tsx';
import type { Bar } from './bars.tsx';
import { StoryMap } from './story-map.tsx';

type Counts = ReturnType<typeof enactedCounts>;
type Lines = ReturnType<typeof lineCounts>;

function Money({ rows }: { rows: Lines }): ReactElement {
  const t = en.story.money;
  return (
    <>
      <Bars
        caption={t.chart}
        limit={rows.length}
        rows={rows.map((row) => {
          const total = row.province + row.city + row.none;
          return {
            label: `${row.year}, ${row.enacted ? t.enacted : t.proposed}`,
            value: total,
            text: en.townMoney.count(total),
            colour: row.enacted ? undefined : 'var(--line)',
          };
        })}
      />
      {/* A scrollable region must be reachable by keyboard. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <section className="scroll" aria-label={t.caption} tabIndex={0}>
      <table>
        <caption>{t.caption}</caption>
        <thead>
          <tr>
            {[t.year, t.stage, ...Object.values(en.budget.areas)].map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.year} ${row.enacted}`}>
              <th scope="row">
                <Link href={`/budget/${row.year}/`} prefetch={false}>
                  {row.year}
                </Link>
              </th>
              <td>{row.enacted ? t.enacted : t.proposed}</td>
              <td>{row.province}</td>
              <td>{row.city}</td>
              <td>{row.none}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </section>
    </>
  );
}

function Building({ places, counts }: { places: Places; counts: Counts }): ReactElement {
  const t = en.story.building;
  const bar = (href: string, label: string, count: number): Bar => ({
    href: `/infrastructure/${href}/`,
    label,
    value: count,
    text: en.infrastructure.records(count),
    colour: colorOf(count),
  });
  const rows = [
    ...places.units
      .map(({ properties: { psgc, name } }) => bar(psgc, name, counts.byPlace[psgc] ?? 0))
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label)),
    bar('not-placed', en.infrastructure.notPlaced, counts.notPlaced),
  ];
  return (
    <>
      <h3>{t.classes}</h3>
      <ul className="classes">
        {CLASSES.map((c) => (
          <li key={c.label}>
            <span style={{ background: c.color }} />
            {c.label}
          </li>
        ))}
      </ul>
      <Bars caption={t.list} rows={rows} />
    </>
  );
}

function Irrigation({ rows }: { rows: { name: string; count: number }[] }): ReactElement {
  const t = en.story.economy;
  return (
    <>
      <Bars caption={t.list} rows={rows.map((r) => ({ label: r.name, value: r.count, text: t.projects(r.count) }))} />
      <p>
        <Link href="/agriculture/" prefetch={false}>
          {t.link}
        </Link>
      </p>
    </>
  );
}

function Services({ rows }: { rows: { name: string; count: number }[] }): ReactElement {
  const t = en.story.services;
  return (
    <>
      <Bars caption={t.list} rows={rows.map((r) => ({ label: r.name, value: r.count, text: en.facilities.count(r.count) }))} />
      <p>
        <Link href="/facilities/" prefetch={false}>
          {t.link}
        </Link>
      </p>
    </>
  );
}

function Risk(): ReactElement {
  const t = en.story.risk;
  return (
    <>
      <h3>{t.list}</h3>
      <ul>
        {Object.values(en.hazards.layers).map(({ name }) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      <ul>
        {en.hazards.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <p>
        <Link href="/hazards/" prefetch={false}>
          {t.link}
        </Link>
      </p>
    </>
  );
}

function Explore(): ReactElement {
  return (
    <ul>
      {[
        ['/map/', en.homeMap],
        ['/places/', en.homePlaces],
        ['/data/', en.nav.data],
      ].map(([href, label]) => (
        <li key={href}>
          <Link href={href} prefetch={false}>
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Story({
  places,
  datasets,
  counts,
  lines,
  irrigation,
  services,
}: {
  places: Places;
  datasets: Release['datasets'] | undefined;
  counts: Counts | null;
  lines: Lines | null;
  irrigation: { name: string; count: number }[] | null;
  services: { name: string; count: number }[] | null;
}): ReactElement {
  const resolved = resolveScenes(places, datasets);
  const shown = (id: string): boolean => resolved.some((s) => s.id === id && s.status === 'available');
  const map = mapPaths(places.units);
  return (
    <div className="story">
      <StoryMap
        scenes={resolved.map(({ id, camera, layers }) => ({ id, camera, layers }))}
        counts={counts && shown('building') ? counts.byPlace : null}
      >
        <svg className="map" viewBox={map.viewBox} role="img" aria-label={en.story.overview}>
          {map.paths.map((p) => (
            <a key={p.psgc} href={`/map/?place=${p.psgc}`} tabIndex={-1}>
              <title>{p.name}</title>
              <path d={p.d} className={p.type === 'highly_urbanized_city' ? 'city' : undefined} />
            </a>
          ))}
        </svg>
      </StoryMap>
      {resolved.map(({ id, status, note, sources }) => {
        const { title, text, legend, limits } = en.story.scenes[id];
        return (
          <section key={id} id={id} aria-labelledby={`${id}-title`} className="chapter">
            <div className="card">
              <h2 id={`${id}-title`}>{title}</h2>
              <p>{text}</p>
              <p className="fine">{legend}</p>
              <p className="fine">{limits}</p>
              {status !== 'available' && (
                <p>{status === 'unpublished' ? en.notPublished(note) : en.story.status[status]}</p>
              )}
              {id === 'money' && lines && shown(id) && <Money rows={lines} />}
              {id === 'building' && counts && shown(id) && <Building places={places} counts={counts} />}
              {id === 'services' && services && shown(id) && <Services rows={services} />}
              {id === 'economy' && irrigation && shown(id) && <Irrigation rows={irrigation} />}
              {id === 'risk' && shown(id) && <Risk />}
              {id === 'explore' && shown(id) && <Explore />}
              {sources.length > 0 && (
                <details className="sources">
                  <summary>
                    <h3>{en.source}</h3>
                  </summary>
                  <ul>
                    {sources.map((s) => (
                      <li key={`${s.title} ${s.url}`}>
                        {s.title}. {en.period}: {s.period}. <a href={s.url}>{s.organization}</a>. {en.credit}:{' '}
                        {s.credit}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
