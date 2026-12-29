// The hero drawing: every town's outline, and a spike as tall as its share of the largest total.
import type { CSSProperties, ReactElement } from 'react';
import type { Sum } from '../lib/barangays.ts';
import { pesoShort } from '../lib/format.ts';
import { mapPaths } from '../lib/places.ts';
import type { Places } from '../lib/places.ts';
import { centre, toShapes } from '../lib/shapes.ts';
import { en } from '../lib/strings.ts';
import { LATEST, shares } from '../lib/town.ts';
import { RAMP } from './map/stage.ts';

const TILT = 0.62; // the land is squashed, so it reads as seen from the south
const TALLEST = 360;
const HALF = 10;

export function Relief({ places, totals }: { places: Places; totals: Record<string, Sum> /* LATEST year */ }): ReactElement {
  const map = mapPaths(places.units);
  const [, , width, height] = map.viewBox.split(' ').map(Number);
  const share = shares(Object.fromEntries(Object.entries(totals).map(([psgc, sum]) => [psgc, sum.centavos])));
  // Back to front, so a near spike covers a far one.
  const spikes = toShapes(places.units)
    .filter(({ psgc }) => (share[psgc] ?? 0) > 0)
    .map(({ psgc, name, polygons }) => {
      const [x, y] = map.point(centre(polygons)).split(' ').map(Number);
      return { psgc, name, x, y: y * TILT, height: share[psgc] * TALLEST };
    })
    .sort((a, b) => a.y - b.y);
  const top = Math.min(0, ...spikes.map((s) => s.y - s.height)) - 8;
  const tallest = spikes.find((s) => s.height === TALLEST);
  return (
    <figure className="relief">
      <svg className="map" viewBox={`0 ${top} ${width} ${height * TILT - top + 20}`} aria-hidden="true">
        <defs>
          <linearGradient id="spike" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={-TALLEST}>
            {RAMP.flatMap((colour, i) => [
              <stop key={`${colour} from`} offset={i / 4} stopColor={colour} />,
              <stop key={`${colour} to`} offset={(i + 1) / 4} stopColor={colour} />,
            ])}
          </linearGradient>
        </defs>
        <g className="land" transform={`scale(1 ${TILT})`}>
          {map.paths.map((p) => (
            <a key={p.psgc} href={`/map/?place=${p.psgc}`} tabIndex={-1}>
              <title>{p.name}</title>
              <path d={p.d} className={p.type === 'highly_urbanized_city' ? 'city' : undefined} />
            </a>
          ))}
        </g>
        {spikes.map((s, i) => (
          <g key={s.psgc} transform={`translate(${s.x} ${s.y})`}>
            <polygon
              points={`${-HALF},0 ${HALF},0 0,${-s.height}`}
              fill="url(#spike)"
              style={{ '--i': i } as CSSProperties}
            />
          </g>
        ))}
      </svg>
      {tallest && (
        <figcaption>
          {en.hero.caption(LATEST, tallest.name, pesoShort(totals[tallest.psgc].centavos))} {en.townMoney.caution}
        </figcaption>
      )}
    </figure>
  );
}
