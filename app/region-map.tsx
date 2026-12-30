'use client';

import type { ReactElement, ReactNode } from 'react';
import { RADIUS_KM, REGION } from '../lib/region.ts';

// The drawing coordinates of REGION's north-west and south-east corners.
export type Frame = { x0: number; y0: number; x1: number; y1: number };
export type Town = { psgc: string; name: string; d: string; at: [number, number] };

export function project({ x0, y0, x1, y1 }: Frame, [lon, lat]: [number, number]): [number, number] {
  return [
    x0 + ((lon - REGION.west) / (REGION.east - REGION.west)) * (x1 - x0),
    y0 + ((REGION.north - lat) / (REGION.north - REGION.south)) * (y1 - y0),
  ];
}

const DEGREE_KM = (6371 * Math.PI) / 180;

// A pointer drawing of the region; the page's controls and lists are its accessible form.
export function RegionMap({
  frame,
  towns,
  chosen,
  page,
  onSelect,
  children,
}: {
  frame: Frame;
  towns: Town[];
  chosen: Town | undefined;
  page: string;
  onSelect(psgc: string): void;
  children: ReactNode;
}): ReactElement {
  const ring = (town: Town): ReactElement => {
    const [cx, cy] = project(frame, town.at);
    const degrees = RADIUS_KM / DEGREE_KM;
    const [ex, ey] = project(frame, [
      town.at[0] + degrees / Math.cos((town.at[1] * Math.PI) / 180),
      town.at[1] - degrees,
    ]);
    return <ellipse className="ring" cx={cx} cy={cy} rx={ex - cx} ry={ey - cy} />;
  };
  return (
    <svg className="map region" viewBox={`${frame.x0} ${frame.y0} ${frame.x1 - frame.x0} ${frame.y1 - frame.y0}`} aria-hidden="true">
      {towns.map((t) => (
        <a
          key={t.psgc}
          href={`${page}?place=${t.psgc}`}
          tabIndex={-1}
          aria-label={t.name}
          onClick={(e) => {
            e.preventDefault();
            onSelect(t.psgc);
          }}
        >
          <path d={t.d}>
            <title>{t.name}</title>
          </path>
        </a>
      ))}
      {chosen && ring(chosen)}
      {children}
    </svg>
  );
}
