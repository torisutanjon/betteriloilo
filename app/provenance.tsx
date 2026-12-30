import { useId } from 'react';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { day } from '../lib/format.ts';
import type { Places } from '../lib/places.ts';
import { en } from '../lib/strings.ts';
import { dataDir, readChecks, readLive } from '../pipeline/store.ts';
import type { Check } from '../pipeline/store.ts';

export function Checked({ check }: { check: Check | undefined }): ReactElement | null {
  if (!check) return null;
  return (
    <p>
      {en.lastChecked(day(check.at))}
      {check.status === 'failed' && `. ${en.checkFailed}`}
      {check.status === 'quarantined' && `. ${en.checkQuarantined}`}
    </p>
  );
}

export function Provenance({ places }: { places: Pick<Places, 'dataset' | 'disclaimer'> | null }): ReactElement {
  const heading = useId();
  const release = places && readLive(dataDir);
  if (!places || !release) return <p>{en.noRelease}</p>;
  const { sources, snapshots, period, coverage, rights, gaps } = places.dataset;
  return (
    <section aria-labelledby={heading}>
      <h2 id={heading}>{en.about}</h2>
      <dl>
        <dt>{en.coverage}</dt>
        <dd>{coverage}</dd>
        <dt>{en.period}</dt>
        <dd>{period}</dd>
        <dt>{en.source}</dt>
        {sources.map((s) => (
          <dd key={s.id}>
            <a href={s.landingUrl}>{s.organization}</a>
          </dd>
        ))}
        <dt>{en.retrieved}</dt>
        {[...new Set(snapshots.map((s) => day(s.retrievedAt)))].map((d) => (
          <dd key={d}>{d}</dd>
        ))}
        <dt>{en.released}</dt>
        <dd>{day(release.publishedAt)}</dd>
        <dt>{en.limitations}</dt>
        {[...gaps, ...(places.disclaimer ? [places.disclaimer] : [])].map((gap) => (
          <dd key={gap}>{gap}</dd>
        ))}
        <dt>{en.licence}</dt>
        <dd>{rights.licence}</dd>
        <dt>{en.credit}</dt>
        <dd>{rights.attribution}</dd>
      </dl>
      <Checked check={readChecks(dataDir)[places.dataset.id]} />
      <p>
        <Link href="/feedback/" prefetch={false}>{en.report}</Link>
      </p>
    </section>
  );
}
