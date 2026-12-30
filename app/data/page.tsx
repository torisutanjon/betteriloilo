import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { day } from '../../lib/format.ts';
import type { Release } from '../../lib/schemas.ts';
import { en } from '../../lib/strings.ts';
import { dataDir, readChecks, readLive } from '../../pipeline/store.ts';
import type { Check } from '../../pipeline/store.ts';
import { Checked } from '../provenance.tsx';
import { Filter } from './filter.tsx';

export const metadata: Metadata = { title: 'Data catalog - BetterIloilo' };

type Dataset = Release['datasets'][number];

const size = (bytes: number): string =>
  new Intl.NumberFormat('en', {
    style: 'unit',
    unit: bytes < 1_000_000 ? 'kilobyte' : 'megabyte',
    maximumFractionDigits: 1,
  }).format(bytes / (bytes < 1_000_000 ? 1_000 : 1_000_000));

function Card({ dataset, check }: { dataset: Dataset; check: Check | undefined }): ReactElement {
  const { title, sources, snapshots, period, records, coverage, rights, gaps, files } = dataset;
  // Map tiles are counted, not linked one by one.
  const tiles = files.filter((f) => f.path.endsWith('.pbf'));
  const linked = files.filter((f) => !f.path.endsWith('.pbf'));
  return (
    <article>
      <h2>{title}</h2>
      <dl>
        <dt>Source</dt>
        {sources.map((s) => (
          <dd key={s.id}>
            <a href={s.landingUrl}>{s.organization}</a>
          </dd>
        ))}
        <dt>Period</dt>
        <dd>{period}</dd>
        <dt>Retrieved</dt>
        {[...new Set(snapshots.map((s) => day(s.retrievedAt)))].map((d) => (
          <dd key={d}>{d}</dd>
        ))}
        <dt>Records</dt>
        <dd>{records}</dd>
        <dt>Coverage</dt>
        <dd>{coverage}</dd>
        <dt>Licence</dt>
        <dd>{rights.licence}</dd>
        <dt>Credit</dt>
        <dd>{rights.attribution}</dd>
      </dl>
      <Checked check={check} />
      {gaps.length > 0 && (
        <>
          <h3>Known gaps</h3>
          <ul>
            {gaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        </>
      )}
      <h3>Downloads</h3>
      {files.length > 0 ? (
        <ul>
          {linked.map(({ path, bytes }) => (
            <li key={path}>
              <a href={`/data/${path}`} download>
                {`${title}: ${path.split('/').pop()} (${path.split('.').pop()!.toUpperCase()}, ${size(bytes)})`}
              </a>
            </li>
          ))}
          {tiles.length > 0 && (
            <li>{`${tiles.length} map tiles (PBF, ${size(tiles.reduce((sum, f) => sum + f.bytes, 0))} together), each listed in the release manifest`}</li>
          )}
        </ul>
      ) : (
        <p>{`Not downloadable: ${rights.note}`}</p>
      )}
    </article>
  );
}

export default function DataCatalog(): ReactElement {
  const release = readLive(dataDir);
  const checks = readChecks(dataDir);
  return (
    <main>
      <h1>Data catalog</h1>
      <p>
        <Link href="/feedback/" prefetch={false}>{en.report}</Link>
      </p>
      {release === null ? (
        <p>No data release is included in this build.</p>
      ) : (
        <>
          <p>
            {`Release ${release.version}, published ${day(release.publishedAt)}. `}
            <a href="/data/release.json" download>
              Release manifest (JSON)
            </a>
          </p>
          <Filter
            items={release.datasets.map((d) => ({
              id: d.id,
              text: [
                d.title,
                d.coverage,
                d.period,
                d.rights.licence,
                d.rights.attribution,
                ...d.sources.map((s) => s.organization),
                ...d.gaps,
              ].join(' '),
              downloadable: d.files.length > 0,
              card: <Card dataset={d} check={checks[d.id]} />,
            }))}
          />
        </>
      )}
    </main>
  );
}
