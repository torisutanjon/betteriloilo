// The panel's graphs, drawn without a library. Every number is also written out.
import type { CSSProperties, ReactElement } from 'react';
import type { Bucket, Sum, TownLine } from '../../lib/barangays.ts';
import { peso, pesoShort } from '../../lib/format.ts';
import { en } from '../../lib/strings.ts';
import { shares, valueOf, YEARS } from '../../lib/town.ts';
import type { byYear, Metric } from '../../lib/town.ts';
import { classOf } from './stage.ts';

const BUCKETS: readonly Bucket[] = ['one', 'several', 'town'];
const BUCKET_COLOURS: Record<Bucket, string> = { one: '#C9574F', several: '#0B5C6B', town: '#6F8AA3' };

const short = (sum: Sum, metric: Metric): string =>
  metric === 'money' ? pesoShort(sum.centavos) : en.townMoney.count(sum.lines);
const sumOf = (sums: Sum[]): Sum =>
  sums.reduce((a, b) => ({ centavos: a.centavos + b.centavos, lines: a.lines + b.lines }), { centavos: 0, lines: 0 });
const percent = (share: number): string => `${share * 100}%`;
const fill = (bucket: Bucket, size: CSSProperties): CSSProperties => ({ ...size, background: BUCKET_COLOURS[bucket] });

export function Split({ buckets, metric }: { buckets: Record<Bucket, Sum>; metric: Metric }): ReactElement {
  const total = valueOf(sumOf(BUCKETS.map((b) => buckets[b])), metric);
  const share = (bucket: Bucket): number => (total > 0 ? valueOf(buckets[bucket], metric) / total : 0);
  return (
    <figure className="atlas-chart atlas-split">
      <figcaption>{en.atlas.split(Math.round(share('one') * 100), metric)}</figcaption>
      <div className="atlas-split-bar" aria-hidden="true">
        {BUCKETS.map((bucket) => (
          <span key={bucket} style={fill(bucket, { width: percent(share(bucket)) })} />
        ))}
      </div>
      <ul className="atlas-legend">
        {BUCKETS.map((bucket) => (
          <li key={bucket}>
            <span className="atlas-swatch" style={fill(bucket, {})} aria-hidden="true" />
            <span>{en.townMoney.buckets[bucket]}</span>
            {/* An empty bucket shows no amount: nothing found is not zero pesos. */}
            <strong>
              {buckets[bucket].lines > 0 && `${peso(buckets[bucket].centavos)}, `}
              {en.townMoney.count(buckets[bucket].lines)}
            </strong>
          </li>
        ))}
      </ul>
    </figure>
  );
}

type YearsProps = {
  rows: ReturnType<typeof byYear>;
  metric: Metric;
  year: string;
  onYear: (year: string) => void;
};

export function Years({ rows, metric, year, onYear }: YearsProps): ReactElement {
  const columns = rows.map((r) => ({ ...r, sum: sumOf(BUCKETS.map((b) => r.buckets[b])) }));
  const top = columns.toSorted((a, b) => valueOf(b.sum, metric) - valueOf(a.sum, metric))[0];
  const largest = valueOf(top.sum, metric);
  return (
    <figure className="atlas-chart atlas-years">
      <figcaption>{en.atlas.years(top.year, short(top.sum, metric))}</figcaption>
      <div className="atlas-columns">
        {columns.map((c) => (
          <button
            key={c.year}
            type="button"
            className="atlas-column"
            aria-pressed={year === c.year}
            onClick={() => onYear(c.year)}
          >
            <span className="atlas-value">{c.sum.lines > 0 ? short(c.sum, metric) : en.atlas.flat}</span>
            <span className="atlas-stack" aria-hidden="true">
              {BUCKETS.map((bucket) => (
                <span
                  key={bucket}
                  style={fill(bucket, {
                    height: percent(largest > 0 ? valueOf(c.buckets[bucket], metric) / largest : 0),
                  })}
                />
              ))}
            </span>
            <span className="atlas-name">{c.year}</span>
          </button>
        ))}
      </div>
      <button type="button" className="atlas-button" aria-pressed={year === 'all'} onClick={() => onYear('all')}>
        {en.atlas.all}
      </button>
    </figure>
  );
}

type Row = { code: string; name: string; sum: Sum; note?: string };
type RankingProps = { rows: Row[]; metric: Metric; selected: string | null; onPick: (code: string) => void };

export function Ranking({ rows, metric, selected, onPick }: RankingProps): ReactElement {
  const sorted = rows.toSorted(
    (a, b) => valueOf(b.sum, metric) - valueOf(a.sum, metric) || a.name.localeCompare(b.name),
  );
  const share = shares(Object.fromEntries(sorted.map((r) => [r.code, valueOf(r.sum, metric)])));
  const list = (part: Row[]): ReactElement => (
    <ol className="atlas-rows">
      {part.map((r) => (
        <li key={r.code}>
          <button type="button" className="atlas-row" aria-pressed={selected === r.code} onClick={() => onPick(r.code)}>
            <span className="atlas-name">{r.name}</span>
            {/* A row with only shared lines, or none, shows words and no amount. */}
            <span className="atlas-value">
              {r.sum.lines > 0 ? short(r.sum, metric) : r.note ? en.townMoney.noOwn : en.atlas.flat}
            </span>
            {r.note && <span className="atlas-row-note">{r.note}</span>}
            <span className="atlas-bar" aria-hidden="true">
              <span style={{ width: percent(share[r.code] ?? 0), background: classOf(share[r.code] ?? 0) }} />
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
  const [first] = sorted;
  return (
    <figure className="atlas-chart atlas-ranking">
      <figcaption>
        {first && first.sum.lines > 0 ? en.atlas.top(first.name, short(first.sum, metric)) : en.atlas.noneOnMap}
      </figcaption>
      {list(sorted.slice(0, 10))}
      {sorted.length > 10 && (
        <details>
          <summary>{en.atlas.rest(sorted.length - 10)}</summary>
          {list(sorted.slice(10))}
        </details>
      )}
    </figure>
  );
}

const WIDTH = 360;
const LEFT = 40; // room for the year labels
const ROW = 32;
const DOT = 5;

export function Dots({ lines }: { lines: TownLine[] }): ReactElement | null {
  if (lines.length === 0) return null;
  const top = lines.reduce((a, b) => (b.centavos > a.centavos ? b : a));
  const years = YEARS.filter((year) => lines.some((l) => l.year === year));
  const caption = en.atlas.dots(peso(top.centavos), top.year);
  const x = (centavos: number): number => LEFT + (top.centavos > 0 ? centavos / top.centavos : 0) * (WIDTH - LEFT - DOT);
  const y = (year: string): number => years.indexOf(year) * ROW + ROW / 2;
  const axis = years.length * ROW + 12;
  return (
    <figure className="atlas-chart atlas-dots">
      <figcaption>{caption}</figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${axis + 4}`} role="img" aria-label={caption}>
        {years.map((year) => (
          <g key={year}>
            <line x1={LEFT} x2={WIDTH} y1={y(year)} y2={y(year)} stroke="currentColor" strokeOpacity={0.15} />
            <text x={0} y={y(year) + 4} fontSize={12} fill="currentColor">
              {year}
            </text>
          </g>
        ))}
        {lines.map((l) => (
          <circle key={l.id} cx={x(l.centavos)} cy={y(l.year)} r={DOT} fill={BUCKET_COLOURS[l.bucket]} fillOpacity={0.5}>
            <title>{`${l.title}: ${peso(l.centavos)}`}</title>
          </circle>
        ))}
        <text x={LEFT} y={axis} fontSize={12} fill="currentColor">
          0
        </text>
        <text x={WIDTH} y={axis} fontSize={12} textAnchor="end" fill="currentColor">
          {pesoShort(top.centavos)}
        </text>
      </svg>
    </figure>
  );
}
