import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { peso } from '../../lib/format.ts';
import { readLayers } from '../../lib/layers.ts';
import { en } from '../../lib/strings.ts';
import { Project } from '../../pipeline/adapters/irrigation.ts';
import { dataDir } from '../../pipeline/store.ts';
import { Bars } from '../bars.tsx';
import { Provenance } from '../provenance.tsx';

export const metadata: Metadata = { title: 'Agriculture - BetterIloilo' };

export default function AgriculturePage(): ReactElement {
  const data = readLayers(dataDir, 'irrigation', Project);
  const t = en.agriculture;
  const projects = data?.layers['irrigation-projects'].map((p) => p.properties) ?? [];
  const reported = projects
    .flatMap(({ title, municipality, accomplishment }) =>
      // Several projects share a title; the place tells them apart.
      accomplishment === null
        ? []
        : [{ label: `${title}, ${municipality}`, value: accomplishment, text: `${accomplishment}%` }],
    )
    .toSorted((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const silent = projects.length - reported.length;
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
          <Bars caption={t.chart} rows={reported} max={100} />
          {silent > 0 && <p>{t.noFigure(silent)}</p>}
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
