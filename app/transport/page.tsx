import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { z } from 'zod';
import { readLayers } from '../../lib/layers.ts';
import { mapPaths, readPlaces } from '../../lib/places.ts';
import { en } from '../../lib/strings.ts';
import { Place, Road } from '../../pipeline/adapters/osm.ts';
import { dataDir } from '../../pipeline/store.ts';
import { Bars } from '../bars.tsx';
import { Provenance } from '../provenance.tsx';

export const metadata: Metadata = { title: 'Transport - BetterIloilo' };

const Position = z.tuple([z.number(), z.number()]);
const Point = z.object({ coordinates: Position, approximate: z.boolean().optional() });
const Lines = z.object({ coordinates: z.array(z.array(Position)) });

export default function TransportPage(): ReactElement {
  const data = readLayers(dataDir, 'transport', z.unknown());
  const places = readPlaces(dataDir);
  const t = en.transport;
  if (!data || !places)
    return (
      <main>
        <h1>{t.title}</h1>
        <Provenance places={null} />
      </main>
    );

  const map = mapPaths(places.units);
  const stops = data.layers.terminals.map(({ properties, geometry }) => ({
    ...Place.parse(properties),
    ...Point.parse(geometry),
  }));
  const roads = data.layers['main-roads'].map(({ properties, geometry }) => ({
    ...Road.parse(properties),
    ...Lines.parse(geometry),
  }));
  // One path per road class keeps the page small.
  const classes = Road.shape.highway.options
    .map((highway) => {
      const of = roads.filter((r) => r.highway === highway);
      return {
        highway,
        d: of.flatMap((r) => r.coordinates.map((line) => `M${line.map(map.point).join('L')}`)).join(''),
        names: of.flatMap((r) => (r.name ? [r.name] : [])).toSorted((a, b) => a.localeCompare(b)),
      };
    })
    .filter((c) => c.d !== '');
  const groups = places.areas
    .map((area) => ({
      area: area.name,
      stops: stops.filter((s) => s.areaId === area.id).toSorted((a, b) => a.name.localeCompare(b.name)),
    }))
    .filter((g) => g.stops.length > 0)
    .toSorted((a, b) => a.area.localeCompare(b.area));

  const counts = groups
    .map((g) => ({ label: g.area, value: g.stops.length, text: t.count(g.stops.length) }))
    .toSorted((a, b) => b.value - a.value || a.label.localeCompare(b.label));

  return (
    <main>
      <h1>{t.title}</h1>
      <ul>
        {t.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      {/* The lists below are the text form of the map. */}
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an inline drawing, not an image file */}
      <svg className="map" viewBox={map.viewBox} role="img" aria-label={t.map(stops.length)}>
        {map.paths.map((p) => (
          <path key={p.psgc} d={p.d} className={p.type === 'highly_urbanized_city' ? 'city' : undefined} />
        ))}
        {classes.map((c) => (
          // A style, not an attribute: the stylesheet fills and strokes map paths.
          <path key={c.highway} className="road" d={c.d} style={{ fill: 'none', stroke: '#D9D4C7', strokeWidth: 1 }} />
        ))}
        {stops.map((s) => {
          const [cx, cy] = map.point(s.coordinates).split(' ');
          return (
            <circle key={s.osmId} cx={cx} cy={cy} r={4} fill="#F2A93B" stroke="#0E1B2A">
              <title>{s.name}</title>
            </circle>
          );
        })}
      </svg>
      <p>
        <a href="https://www.openstreetmap.org/copyright">{en.culture.attribution}</a> {en.culture.licence}
      </p>
      <h2>{t.terminals}</h2>
      <Bars caption={t.chart} rows={counts} />
      {groups.map(({ area, stops: of }) => (
        <section key={area}>
          <h3>{area}</h3>
          <ul>
            {of.map((s) => (
              <li key={s.osmId}>
                <a href={`https://www.openstreetmap.org/${s.osmId}`}>{s.name}</a> ({s.kind}
                {s.approximate && `, ${en.culture.approximate}`})
              </li>
            ))}
          </ul>
        </section>
      ))}
      <h2>{t.roads}</h2>
      {classes.map((c) => (
        <section key={c.highway}>
          <h3>{t.highway[c.highway]}</h3>
          {c.names.length > 0 && (
            <details>
              <summary>{t.roadCount(c.names.length)}</summary>
              <ul className="columns">
                {c.names.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            </details>
          )}
        </section>
      ))}
      <Provenance places={{ dataset: data.dataset, disclaimer: places.disclaimer }} />
    </main>
  );
}
