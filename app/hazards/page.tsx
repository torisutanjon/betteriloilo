import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { HAZARD_COLOURS } from '../../lib/format.ts';
import { readPlaces } from '../../lib/places.ts';
import { en } from '../../lib/strings.ts';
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

  const polygons = places.units.map(({ properties, geometry: g }) => ({
    name: properties.name,
    rings: g.type === 'Polygon' ? [g.coordinates] : g.coordinates,
  }));
  // The units are the municipalities, the component city and Iloilo City.
  const units = polygons
    .map(({ name, rings }) => {
      const points = rings.flat(2);
      const xs = points.map(([x]) => x);
      const ys = points.map(([, y]) => y);
      const bounds: [number, number, number, number] = [
        Math.min(...xs),
        Math.min(...ys),
        Math.max(...xs),
        Math.max(...ys),
      ];
      return { name, bounds };
    })
    .toSorted((a, b) => a.name.localeCompare(b.name));
  // The outer rings of Iloilo, cut out of the mask.
  const holes = polygons.flatMap(({ rings }) => rings.map((polygon) => polygon[0]));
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
      <HazardMap units={units} holes={holes} />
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
