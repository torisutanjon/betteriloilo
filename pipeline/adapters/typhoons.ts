import { z } from 'zod';
import { REGION } from '../../lib/region.ts';
import type { Adapter } from '../types.ts';
import { parseCsv } from './psgc-mirror.ts';

// The day the original file was downloaded by hand. A newer file means a new input, hash and date.
const RETRIEVED = '2026-12-30';
const INPUT = 'pipeline/inputs/ibtracs-iloilo.csv';
const INPUT_SHA256 = 'f3a76e98610700415117a18b5518b598e4373945696e13e690aca855088cdcd9';
const ORIGINAL =
  'https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.WP.list.v04r01.csv';
const PAGE = 'https://www.ncei.noaa.gov/products/international-best-track-archive';
const LICENCE =
  'Not a named licence. NOAA NCEI states "full and open access" and "open for distribution to contribute to global tropical cyclone research"; commercial use falls under WMO Resolution 40';
const CREDIT =
  'International Best Track Archive for Climate Stewardship (IBTrACS), version 04r01, NOAA National Centers for Environmental Information, doi:10.25921/82ty-9e16. Selected and reshaped.';

export const COLUMNS = ['SID', 'SEASON', 'NAME', 'ISO_TIME', 'NATURE', 'LAT', 'LON', 'TRACK_TYPE', 'TOKYO_WIND', 'TOKYO_PRES'] as const;
export type Row = Record<(typeof COLUMNS)[number], string>;

// What the layer holds for one storm: each list has one entry per point of its line.
export const Track = z.object({
  sid: z.string().regex(/^[0-9]{7}[NS][0-9]{5}$/),
  season: z.int().min(1800),
  name: z.string().min(1).nullable(),
  times: z.array(z.iso.datetime()).min(2),
  // Japan Meteorological Agency: 10-minute sustained wind in knots, pressure in millibars.
  winds: z.array(z.number().positive().nullable()),
  pressures: z.array(z.number().positive().nullable()),
  natures: z.array(z.string()),
});
export type Track = z.infer<typeof Track>;

// Blank is unknown, never zero.
const optional = (column: string, text: string): number | null => {
  if (text.trim() === '') return null;
  const value = Number(text);
  if (!Number.isFinite(value)) throw new Error(`${column} "${text}" is not a number`);
  return value;
};
const degrees = (column: string, text: string): number => {
  const value = optional(column, text);
  if (value === null) throw new Error(`${column} is blank`);
  return value;
};

export const typhoons: Adapter<Row> = {
  id: 'typhoons',
  title: 'Recorded typhoon and storm tracks around Iloilo',
  source: {
    id: 'noaa-ibtracs',
    organization: 'NOAA National Centers for Environmental Information',
    landingUrl: PAGE,
    termsUrl: PAGE,
    access: 'manual',
    status: 'verified',
    cadence: null,
  },
  rights: { status: 'permitted', licence: LICENCE, attribution: CREDIT, note: null },
  period: '1884/2026',
  coverage: `Recorded tropical cyclones with a best-track point between ${REGION.south} and ${REGION.north} degrees north and ${REGION.west} and ${REGION.east} degrees east, with their points within 3 degrees of that area, as downloaded on ${RETRIEVED}`,
  gaps: [
    'Recorded tracks only: not a forecast, warning, risk or damage record',
    'Older tracks are incomplete; recent ones may be provisional',
    'Wind and pressure are Japan Meteorological Agency values, often not recorded',
    'A track is the storm centre: wind and rain reach much further',
    'International names only, not PAGASA local names',
  ],
  maxDrift: 0,

  discover: () => [
    {
      url: ORIGINAL,
      served: 'text/csv',
      mime: 'text/csv',
      sha256: INPUT_SHA256,
      upstreamRevision: 'v04r01',
      published: null,
      maxBytes: 2_000_000,
      file: { path: INPUT, retrievedAt: RETRIEVED },
    },
  ],

  parse: (raws) =>
    raws.flatMap((raw) => {
      const [header = [], ...body] = parseCsv(new TextDecoder('utf-8', { fatal: true }).decode(raw.body));
      const at = COLUMNS.map((name) => {
        const i = header.indexOf(name);
        if (i < 0) throw new Error(`missing CSV column: ${name}`);
        return [name, i] as const;
      });
      return body.map((cells) => Object.fromEntries(at.map(([name, i]) => [name, cells[i] ?? ''])) as Row);
    }),

  normalize(rows) {
    const storms = new Map<string, Row[]>();
    for (const row of rows) storms.set(row.SID, [...(storms.get(row.SID) ?? []), row]);
    const features = [...storms]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([sid, fixes]) => {
        // "YYYY-MM-DD hh:mm:ss" in UTC, so text order is time order.
        fixes.sort((a, b) => (a.ISO_TIME < b.ISO_TIME ? -1 : 1));
        const properties = Track.safeParse({
          sid,
          season: degrees('SEASON', fixes[0].SEASON),
          name: fixes[0].NAME === 'NOT_NAMED' ? null : fixes[0].NAME,
          times: fixes.map((f) => `${f.ISO_TIME.replace(' ', 'T')}Z`),
          winds: fixes.map((f) => optional('TOKYO_WIND', f.TOKYO_WIND)),
          pressures: fixes.map((f) => optional('TOKYO_PRES', f.TOKYO_PRES)),
          natures: fixes.map((f) => f.NATURE),
        });
        if (!properties.success) throw new Error(`storm ${sid}: ${properties.error.message}`);
        const coordinates = fixes.map((f) => [degrees('LON', f.LON), degrees('LAT', f.LAT)]);
        return { type: 'Feature', properties: properties.data, geometry: { type: 'LineString', coordinates } };
      });
    const text = JSON.stringify({ type: 'FeatureCollection', attribution: CREDIT, licence: LICENCE, features });
    return {
      areas: [],
      observations: [],
      evidence: [],
      layers: [{ name: 'typhoons', features: features.length, text }],
    };
  },
};
