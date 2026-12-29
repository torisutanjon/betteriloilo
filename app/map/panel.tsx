// The side panel of /map/. It works without the map, so it must not import maplibre.
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import type { ReactElement, ReactNode } from 'react';
import type { Sum, TownLine } from '../../lib/barangays.ts';
import type { State } from '../../lib/explorer.ts';
import { peso, pesoShort } from '../../lib/format.ts';
import { en } from '../../lib/strings.ts';
import { addUp, byYear, inYear, METRICS, YEARS } from '../../lib/town.ts';
import type { Irrigation, Metric, TownFile } from '../../lib/town.ts';
import { Dots, Ranking, Split, Years } from './charts.tsx';

type Go = (next: Partial<State>) => void;
type Props = {
  state: State;
  go: Go;
  units: { psgc: string; name: string }[];
  totals: Record<string, Record<string /* year or 'all' */, Sum>>;
  town: TownFile | 'loading' | 'failed' | null;
  children?: ReactNode; // the "More layers" block
};

const NONE: Sum = { centavos: 0, lines: 0 };
const periodOf = (year: string): string => (year === 'all' ? `${YEARS[0]} to ${YEARS[YEARS.length - 1]}` : year);

const placeLink = (code: string, name: string): ReactElement => (
  <Link className="atlas-link" href={`/places/${code}/`} prefetch={false}>
    {en.explorer.placePage(name)}
  </Link>
);

function Lines({ lines }: { lines: TownLine[] }): ReactElement {
  return (
    <ul className="atlas-lines">
      {lines.map((l) => (
        <li key={l.id}>
          <span className="atlas-line-meta">
            {l.year}, {l.agency}
          </span>
          <span className="atlas-line-title">
            {l.title}
            {l.mergedLines > 1 && <small> ({en.budget.covers(l.mergedLines)})</small>}
          </span>
          <span className="atlas-line-meta">{en.townMoney.buckets[l.bucket]}</span>
          <a className="atlas-value" href={l.url}>
            {peso(l.centavos)}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Town({ file, state, go }: { file: TownFile; state: State; go: Go }): ReactElement {
  const { atlas: a, townMoney: t } = en;
  const view = inYear(file, state.year);
  const { total, buckets, barangays, unnamed } = addUp(view.lines, view.twoTowns, file.barangays);
  const period = periodOf(state.year);
  // A code from the URL that this town does not have is ignored.
  const picked = file.barangays.find((b) => b.code === state.barangay);
  const own = barangays.find((b) => b.code === picked?.code);
  const ofPicked = (lines: TownLine[]): TownLine[] =>
    picked ? lines.filter((l) => l.barangays.some((b) => b.code === picked.code)) : lines;
  const count = (sum: Sum): string => (state.metric === 'money' ? pesoShort(sum.centavos) : t.count(sum.lines));

  if (total.lines === 0)
    return (
      <>
        {view.twoTowns.length > 0 ? (
          <>
            <p>{t.twoTownsOnly}</p>
            <Lines lines={view.twoTowns} />
          </>
        ) : (
          <p className="atlas-empty">{a.noneYear(file.name, period)}</p>
        )}
        {file.byTitle && <p className="atlas-note">{t.notCounted(file.name)}</p>}
        {state.year !== 'all' && (
          <button type="button" className="atlas-button" onClick={() => go({ year: 'all' })}>
            {a.all}
          </button>
        )}
      </>
    );

  return (
    <>
      <p className="atlas-total">{count(total)}</p>
      <p className="atlas-exact">{peso(total.centavos)}</p>
      <p className="atlas-note">{a.addedUp(total.lines, period)}</p>
      <p className="atlas-note">{t.caution}</p>
      <p className="atlas-note">{t.mix}</p>
      <p className="atlas-onmap">
        {buckets.one.lines === 0
          ? a.noneOnMap
          : state.metric === 'money'
            ? a.onMap(peso(buckets.one.centavos), peso(total.centavos))
            : a.onMapLines(buckets.one.lines, t.count(total.lines))}
      </p>
      {picked && (
        <section className="atlas-pick" aria-label={picked.name}>
          <h3>{picked.name}</h3>
          <p className="atlas-value">{own && own.lines > 0 ? peso(own.centavos) : t.noOwn}</p>
          {own && own.lines > 0 && <p>{t.count(own.lines)}</p>}
          {own && own.shared > 0 && <p>{t.shared(own.shared)}</p>}
          {placeLink(picked.code, picked.name)}
          <button type="button" className="atlas-button" onClick={() => go({ barangay: null })}>
            {a.whole}
          </button>
        </section>
      )}
      <Split buckets={buckets} metric={state.metric} />
      <Years rows={byYear(file.lines)} metric={state.metric} year={state.year} onYear={(year) => go({ year })} />
      {barangays.length > 0 && (
        <Ranking
          rows={barangays.map((b) => ({
            code: b.code,
            name: b.name,
            sum: b,
            note: b.shared > 0 ? t.shared(b.shared) : undefined,
          }))}
          metric={state.metric}
          selected={picked?.code ?? null}
          onPick={(barangay) => go({ barangay })}
        />
      )}
      <Dots lines={view.lines} />
      {unnamed > 0 && <p className="atlas-note">{t.unnamed(unnamed, barangays.length > 0)}</p>}
      <p className="atlas-note">{t.matching}</p>
      <p className="atlas-note">{t.neighbour}</p>
      {file.byTitle && <p className="atlas-note">{t.notCounted(file.name)}</p>}
      <details className="atlas-all-lines" open>
        <summary>{t.table}</summary>
        <Lines lines={ofPicked(view.lines)} />
        {ofPicked(view.twoTowns).length > 0 && (
          <>
            <p className="atlas-note">{t.twoTowns}</p>
            <Lines lines={ofPicked(view.twoTowns)} />
          </>
        )}
      </details>
    </>
  );
}

function IrrigationList({ irrigation }: { irrigation: Irrigation }): ReactElement {
  const t = en.agriculture;
  return (
    <section aria-label={t.table}>
      <h3>{t.table}</h3>
      {t.notes.map((note) => (
        <p key={note} className="atlas-note">
          {note}
        </p>
      ))}
      <ul className="atlas-lines">
        {irrigation.projects.map((p) => (
          <li key={p.id}>
            <span className="atlas-line-title">{p.title}</span>
            <span className="atlas-line-meta">{p.status}</span>
            <span className="atlas-line-meta">
              {t.allotment}: {peso(p.allotment)}
            </span>
            <span className="atlas-line-meta">
              {t.accomplishment}: {p.accomplishment === null ? en.unavailable : `${p.accomplishment}%`}
            </span>
          </li>
        ))}
      </ul>
      <p className="atlas-note">
        {en.credit}: {irrigation.credit}
      </p>
      <Link className="atlas-link" href="/agriculture/" prefetch={false}>
        {en.story.economy.link}
      </Link>
    </section>
  );
}

export function Panel({ state, go, units, totals, town, children }: Props): ReactElement {
  const { atlas: a, townMoney: t } = en;
  const { place, year, metric, barangay } = state;
  const heading = useRef<HTMLHeadingElement>(null);
  const last = useRef({ place, year, barangay });

  // Focus follows a change of place, never the first load. A change of year or barangay
  // takes it only when the control that held it is gone.
  useEffect(() => {
    const before = last.current;
    if (before.place === place && before.year === year && before.barangay === barangay) return;
    last.current = { place, year, barangay };
    if (before.place !== place) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.closest('.atlas-panel')?.scrollTo(0, 0);
      window.scrollTo(0, 0);
    } else if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
  }, [place, year, barangay]);

  // A file of the town shown before is not this town's.
  const file = typeof town === 'object' && town?.psgc === place ? town : null;
  const name = place === null ? a.province : (units.find((u) => u.psgc === place)?.name ?? file?.name);

  return (
    <div className="atlas-body">
      <div className="atlas-controls">
        <label>
          <span>{a.metric}</span>
          <select name="metric" value={metric} onChange={(event) => go({ metric: event.target.value as Metric })}>
            {METRICS.map((m) => (
              <option key={m} value={m}>
                {a.metrics[m]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{a.year}</span>
          <select name="year" value={year} onChange={(event) => go({ year: event.target.value })}>
            <option value="all">{a.all}</option>
            {YEARS.toReversed().map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="atlas-head">
        {place !== null && (
          <button type="button" className="atlas-button" onClick={() => go({ place: null, barangay: null })}>
            {a.back}
          </button>
        )}
        <h2 ref={heading} tabIndex={-1}>
          {name}
        </h2>
      </div>
      {place === null ? (
        <>
          <p>{a.choose}</p>
          <Ranking
            rows={units.map((u) => ({ code: u.psgc, name: u.name, sum: totals[u.psgc]?.[year] ?? NONE }))}
            metric={metric}
            selected={null}
            onPick={(code) => go({ place: code, barangay: null })}
          />
          <p className="atlas-note">{t.caution}</p>
          <p className="atlas-note">{a.noSum}</p>
        </>
      ) : (
        <>
          {file ? (
            <>
              <Town file={file} state={state} go={go} />
              {file.irrigation && <IrrigationList irrigation={file.irrigation} />}
            </>
          ) : town === 'failed' ? (
            <>
              <p className="atlas-empty">{a.failed}</p>
              {placeLink(place, name ?? place)}
            </>
          ) : (
            <p className="atlas-empty">{a.loading}</p>
          )}
          {file && placeLink(place, file.name)}
        </>
      )}
      {children}
    </div>
  );
}
