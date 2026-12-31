import type { ReactElement } from 'react';
import type { Facility } from '../../lib/facilities.ts';
import { mapPaths } from '../../lib/places.ts';
import type { Places } from '../../lib/places.ts';
import { en } from '../../lib/strings.ts';
import { FACILITIES } from '../../pipeline/adapters/osm.ts';
import type { Category } from '../../pipeline/adapters/osm.ts';

const COLOURS: Record<Category, string> = { schools: '#66a3f3', health: '#f4f7fc', police: '#ffe08a', fire: '#ff6b3d' };

// One path of dots per category: a zero-length stroke with a round cap, the same size at every zoom.
export function FacilityMap({ units, facilities }: { units: Places['units']; facilities: Facility[] }): ReactElement {
  const t = en.facilities;
  const map = mapPaths(units);
  const groups = FACILITIES.map((category) => ({ category, found: facilities.filter((f) => f.category === category) }));
  return (
    <>
      {/* The counts and lists on the page are the text form of the map. */}
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an inline drawing, not an image file */}
      <svg className="map facilities" viewBox={map.viewBox} role="img" aria-label={t.map(facilities.length)}>
        {map.paths.map((p) => (
          <path key={p.psgc} d={p.d} className={p.type === 'highly_urbanized_city' ? 'city' : undefined} />
        ))}
        {groups.map(
          ({ category, found }) =>
            found.length > 0 && (
              <path
                key={category}
                className="dots"
                style={{ stroke: COLOURS[category] }}
                d={found.map((f) => `M${map.point(f.coordinates)}h.01`).join('')}
              />
            ),
        )}
      </svg>
      <ul className="classes">
        {groups.map(({ category, found }) => (
          <li key={category}>
            <span style={{ background: COLOURS[category] }} />
            {`${t.categories[category]}: ${found.length}`}
          </li>
        ))}
      </ul>
      <p>
        <a href="https://www.openstreetmap.org/copyright">{t.attribution}</a> {t.licence}
      </p>
    </>
  );
}
