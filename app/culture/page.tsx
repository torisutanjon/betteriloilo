import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { z } from 'zod';
import { readLayers } from '../../lib/layers.ts';
import { mapPaths, readPlaces } from '../../lib/places.ts';
import { en } from '../../lib/strings.ts';
import { Place } from '../../pipeline/adapters/osm.ts';
import { dataDir } from '../../pipeline/store.ts';
import { Bars } from '../bars.tsx';
import { Provenance } from '../provenance.tsx';
import { Search } from './search.tsx';

export const metadata: Metadata = { title: 'Culture and heritage - BetterIloilo' };

const Point = z.object({ coordinates: z.tuple([z.number(), z.number()]), approximate: z.boolean().optional() });

export default function CulturePage(): ReactElement {
  const data = readLayers(dataDir, 'culture', Place);
  const places = readPlaces(dataDir);
  const t = en.culture;
  if (!data || !places)
    return (
      <main>
        <h1>{t.title}</h1>
        <Provenance places={null} />
      </main>
    );

  const map = mapPaths(places.units);
  const spots = data.layers['culture-places'].map(({ properties, geometry }) => ({
    ...properties,
    ...Point.parse(geometry),
  }));
  const groups = places.areas
    .map((area) => ({
      area: area.name,
      places: spots
        .filter((s) => s.areaId === area.id)
        .toSorted((a, b) => a.name.localeCompare(b.name))
        .map((s) => ({
          osmId: s.osmId,
          name: s.name,
          kind: s.kind.replaceAll('_', ' '),
          approximate: s.approximate ?? false,
        })),
    }))
    .filter((g) => g.places.length > 0)
    .toSorted((a, b) => a.area.localeCompare(b.area));

  const counts = groups
    .map((g) => ({ label: g.area, value: g.places.length, text: t.count(g.places.length) }))
    .toSorted((a, b) => b.value - a.value || a.label.localeCompare(b.label));

  return (
    <main>
      <h1>{t.title}</h1>
      <ul>
        {t.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      {/* The list below is the text form of the map. */}
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an inline drawing, not an image file */}
      <svg className="map" viewBox={map.viewBox} role="img" aria-label={t.map(spots.length)}>
        {map.paths.map((p) => (
          <path key={p.psgc} d={p.d} className={p.type === 'highly_urbanized_city' ? 'city' : undefined} />
        ))}
        {spots.map((s) => {
          const [cx, cy] = map.point(s.coordinates).split(' ');
          return (
            <circle key={s.osmId} cx={cx} cy={cy} r={4} fill="#F2A93B" stroke="#0E1B2A">
              <title>{s.name}</title>
            </circle>
          );
        })}
      </svg>
      <p>
        <a href="https://www.openstreetmap.org/copyright">{t.attribution}</a> {t.licence}
      </p>
      <Bars caption={t.chart} rows={counts} />
      <Search groups={groups} />
      <Provenance places={{ dataset: data.dataset, disclaimer: places.disclaimer }} />
    </main>
  );
}
