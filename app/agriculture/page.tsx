import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { peso } from '../../lib/format.ts';
import { readLayers } from '../../lib/layers.ts';
import { en } from '../../lib/strings.ts';
import { Project } from '../../pipeline/adapters/irrigation.ts';
import { dataDir } from '../../pipeline/store.ts';
import { Provenance } from '../provenance.tsx';

export const metadata: Metadata = { title: 'Agriculture - BetterIloilo' };

export default function AgriculturePage(): ReactElement {
  const data = readLayers(dataDir, 'irrigation', Project);
  const t = en.agriculture;
  return (
    <main>
      <h1>{t.title}</h1>
      {data ? (
        <>
          <ul>
            {t.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          {/* A scrollable region must be reachable by keyboard. */}
          {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
          <section className="scroll" aria-label={t.table} tabIndex={0}>
            <table>
              <caption>{t.table}</caption>
              <thead>
                <tr>
                  {[t.project, t.place, t.status, t.allotment, t.contractCost, t.disbursement, t.accomplishment].map(
                    (heading) => (
                      <th key={heading} scope="col">
                        {heading}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {data.layers['irrigation-projects'].map(({ properties: p }) => (
                  <tr key={p.id}>
                    <th scope="row">{p.title}</th>
                    <td>{p.municipality}</td>
                    <td>{p.status}</td>
                    <td>{peso(p.allotment)}</td>
                    <td>{peso(p.contractCost)}</td>
                    <td>{peso(p.disbursement)}</td>
                    <td>{p.accomplishment === null ? en.unavailable : `${p.accomplishment}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <Provenance places={{ dataset: data.dataset, disclaimer: null }} />
        </>
      ) : (
        <Provenance places={null} />
      )}
    </main>
  );
}
