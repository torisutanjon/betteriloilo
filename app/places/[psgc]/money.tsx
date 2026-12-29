import Link from 'next/link';
import type { ReactElement } from 'react';
import type { Bucket, TownLine, TownMoney } from '../../../lib/barangays.ts';
import { peso } from '../../../lib/format.ts';
import { en } from '../../../lib/strings.ts';
import { byYear } from '../../../lib/town.ts';
import { Bars } from '../../bars.tsx';

const BUCKETS: readonly Bucket[] = ['one', 'several', 'town'];

const link = ({ code, name }: { code: string; name: string }): ReactElement => (
  <Link href={`/places/${code}/`} prefetch={false}>
    {name}
  </Link>
);

function Table({ label, head, children }: { label: string; head: string[]; children: ReactElement[] }): ReactElement {
  return (
    // A scrollable region must be reachable by keyboard.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <section className="scroll" aria-label={label} tabIndex={0}>
      <table>
        <thead>
          <tr>
            {head.map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </section>
  );
}

function Lines({ label, lines }: { label: string; lines: TownLine[] }): ReactElement {
  const { townMoney: t } = en;
  const head = [en.story.money.year, en.budget.item, en.infrastructure.agency, t.countedAs, t.amount];
  return (
    <Table label={label} head={head}>
      {lines.map((l) => (
        <tr key={l.id}>
          <td>{l.year}</td>
          <th scope="row">
            {l.title}
            {l.mergedLines > 1 && <small> ({en.budget.covers(l.mergedLines)})</small>}
          </th>
          <td>{l.agency}</td>
          <td>
            {t.buckets[l.bucket]}
            {l.barangays.map((b, n) => (
              <span key={b.code}>
                {n > 0 ? ', ' : ': '}
                {link(b)}
              </span>
            ))}
          </td>
          <td>
            <a href={l.url}>{peso(l.centavos)}</a>
          </td>
        </tr>
      ))}
    </Table>
  );
}

type Props = { name: string; money: TownMoney; byTitle: boolean };

export function Money({ name, money, byTitle }: Props): ReactElement {
  const { townMoney: t } = en;
  const { total, buckets, barangays, unnamed, lines, twoTowns } = money;
  // The City's lines are placed by area, so none is missed for how its title is written.
  const notCounted = byTitle && <p>{t.notCounted(name)}</p>;
  const years = byYear(lines).map(({ year, buckets: of }) => {
    const found = BUCKETS.reduce((n, b) => n + of[b].lines, 0);
    const value = BUCKETS.reduce((n, b) => n + of[b].centavos, 0);
    // A year without a line is not a year of zero pesos.
    return { label: year, value, text: found > 0 ? peso(value) : en.atlas.noLine };
  });
  const own = barangays
    .filter((b) => b.lines > 0)
    .slice(0, 10)
    .map((b) => ({ label: b.name, value: b.centavos, text: peso(b.centavos), href: `/places/${b.code}/` }));
  return (
    <>
      <h2>{t.title(name)}</h2>
      {total.lines > 0 ? (
        <>
          <p className="atlas-total">
            <strong>{peso(total.centavos)}</strong>
          </p>
          <p>{t.neighbour}</p>
          {notCounted}
          <p>{t.addedUp(total.lines)}</p>
          <p>{t.caution}</p>
          <p>{t.mix}</p>
          <dl>
            {BUCKETS.map((bucket) => (
              <div key={bucket}>
                <dt>{t.buckets[bucket]}</dt>
                {/* An empty bucket shows no amount: nothing found is not zero pesos. */}
                <dd>
                  {buckets[bucket].lines > 0 && `${peso(buckets[bucket].centavos)}, `}
                  {t.count(buckets[bucket].lines)}
                </dd>
              </div>
            ))}
          </dl>
          <Bars caption={t.perYear(name)} rows={years} />
          <Bars caption={t.perBarangay} rows={own} />
          {barangays.length > 0 && (
            <>
              <h3>{t.ranking}</h3>
              <Table label={t.ranking} head={[en.types.barangay, t.amount, t.sharedLines]}>
                {barangays.map((b) => (
                  <tr key={b.code}>
                    <th scope="row">{link(b)}</th>
                    <td>{b.lines > 0 ? peso(b.centavos) : t.noOwn}</td>
                    <td>{b.shared > 0 && t.shared(b.shared)}</td>
                  </tr>
                ))}
              </Table>
            </>
          )}
          {unnamed > 0 && <p>{t.unnamed(unnamed, barangays.length > 0)}</p>}
          <p>{t.matching}</p>
          <h3>{t.table}</h3>
          <Lines label={t.table} lines={lines} />
          {twoTowns.length > 0 && (
            <>
              <p>{t.twoTowns}</p>
              <Lines label={t.twoTowns} lines={twoTowns} />
            </>
          )}
        </>
      ) : twoTowns.length > 0 ? (
        <>
          <p>{t.twoTownsOnly}</p>
          <Lines label={t.twoTownsOnly} lines={twoTowns} />
        </>
      ) : (
        <>
          <p>{t.none(name)}</p>
          {notCounted}
        </>
      )}
    </>
  );
}
