import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { HAZARD_COLOURS } from '../../lib/format.ts';
import { readPlaces, unitShapes } from '../../lib/places.ts';
import { en } from '../../lib/strings.ts';
import { tileNames } from '../../lib/tiles.ts';
import { dataDir, readLive } from '../../pipeline/store.ts';
import { Provenance } from '../provenance.tsx';
import { HazardMap } from './map.tsx';

export const metadata: Metadata = { title: 'Hazard maps - BetterIloilo' };

export default function HazardsPage(): ReactElement {
  const dataset = readLive(dataDir)?.datasets.find((d) => d.id === 'hazards');
  const places = readPlaces(dataDir);
  const t = en.hazards;
  if (!dataset || dataset.files.length === 0 || !places)
    return (
      <main>
        <h1>{t.title}</h1>
        <Provenance places={null} />
      </main>
    );

  // The units are the municipalities, the component city and Iloilo City.
  const { units, holes } = unitShapes(places.units);
  const tiles = tileNames(dataset.files);
  const { published, upstreamRevision } = dataset.snapshots[0];

  return (
    <main>
      <h1>{t.title}</h1>
      <ul>
        {t.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <p>{t.edition(published ?? '', upstreamRevision?.slice(0, 7) ?? '')}</p>
      <HazardMap units={units} holes={holes} tiles={tiles} />
      <h2>{t.legend}</h2>
      {Object.entries(t.layers).map(([id, layer]) => (
        <section key={id}>
          <h3>{layer.name}</h3>
          <ul className="classes">
            {layer.classes.map((label, i) => (
              <li key={label}>
                <span style={{ background: HAZARD_COLOURS[i] }} />
                {label}
              </li>
            ))}
          </ul>
          <p>{layer.note}</p>
        </section>
      ))}
      <p>
        {t.attribution} <a href="https://opendatacommons.org/licenses/odbl/1-0/">{t.licence}</a>
      </p>
      <Provenance places={{ dataset, disclaimer: places.disclaimer }} />
    </main>
  );
}
