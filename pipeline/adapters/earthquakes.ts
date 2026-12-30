import { z } from 'zod';
import { REGION } from '../../lib/region.ts';
import type { Adapter } from '../types.ts';
import { parseCsv } from './psgc-mirror.ts';

const MIN_MAG = 4.5;
// Exclusive, UTC. Move it forward to publish newer events.
const END = '2026-12-01';
const URL_ =
  `https://earthquake.usgs.gov/fdsnws/event/1/query.csv?starttime=1900-01-01&endtime=${END}` +
  `&minlatitude=${REGION.south}&maxlatitude=${REGION.north}` +
  `&minlongitude=${REGION.west}&maxlongitude=${REGION.east}` +
  `&minmagnitude=${MIN_MAG}&eventtype=earthquake&orderby=time-asc`;
const LICENCE = 'U.S. public domain (USGS); events marked ISC-GEM: CC BY-SA 3.0';
const CREDIT =
  'U.S. Geological Survey, ANSS Comprehensive Earthquake Catalog (ComCat); ISC-GEM Global Instrumental Earthquake Catalogue, International Seismological Centre and GEM Foundation. Selected and reshaped.';

const COLUMNS = ['time', 'latitude', 'longitude', 'depth', 'mag', 'magType', 'magError', 'place', 'net', 'id', 'type'] as const;
export type Row = Record<(typeof COLUMNS)[number], string>;

// What the layer holds for one event.
export const Quake = z.object({
  id: z.string().regex(/^[a-z0-9]+$/),
  time: z.iso.datetime(),
  mag: z.number().min(MIN_MAG),
  magType: z.string().min(1),
  magError: z.number().nonnegative().nullable(),
  depth: z.number(),
  place: z.string(),
  catalogue: z.enum(['USGS', 'ISC-GEM']),
});
export type Quake = z.infer<typeof Quake>;

// Blank is not zero.
const number = (column: string, text: string): number => {
  const value = text.trim() === '' ? NaN : Number(text);
  if (!Number.isFinite(value)) throw new Error(`${column} "${text}" is not a number`);
  return value;
};

export const earthquakes: Adapter<Row> = {
  id: 'earthquakes',
  title: 'Recorded earthquakes of magnitude 4.5 or more around Iloilo, since 1900',
  source: {
    id: 'usgs-comcat',
    organization: 'U.S. Geological Survey',
    landingUrl: 'https://earthquake.usgs.gov/data/comcat/',
    termsUrl: 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits',
    access: 'api',
    status: 'verified',
    cadence: null,
  },
  rights: { status: 'permitted', licence: LICENCE, attribution: CREDIT, note: null },
  period: '1900/2026',
  coverage: `Recorded earthquakes of magnitude ${MIN_MAG} or more with an epicentre between ${REGION.south} and ${REGION.north} degrees north and ${REGION.west} and ${REGION.east} degrees east, from 1900 to before ${END} (UTC)`,
  gaps: [
    'Recorded events only: not a forecast, warning, risk or damage record',
    'Old records are incomplete',
    'Magnitude types are not strictly comparable',
    'Many depths are assumed values',
    'Locations can be off by many kilometres',
  ],
  maxDrift: 0,

  discover: () => [
    {
      url: URL_,
      served: 'text/csv',
      mime: 'text/csv',
      sha256: null,
      upstreamRevision: null,
      published: null,
      maxBytes: 2_000_000,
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
    const features = rows.map((row) => {
      if (row.type !== 'earthquake') throw new Error(`event ${row.id} is a ${row.type}`);
      const lon = number('longitude', row.longitude);
      const lat = number('latitude', row.latitude);
      if (lon < REGION.west || lon > REGION.east || lat < REGION.south || lat > REGION.north)
        throw new Error(`event ${row.id} is outside the region`);
      const properties = Quake.parse({
        id: row.id,
        time: row.time,
        mag: number('mag', row.mag),
        magType: row.magType,
        magError: row.magError.trim() === '' ? null : number('magError', row.magError),
        depth: number('depth', row.depth),
        place: row.place,
        catalogue: row.net.startsWith('iscgem') ? 'ISC-GEM' : 'USGS',
      });
      if (Date.parse(properties.time) >= Date.parse(END)) throw new Error(`event ${row.id} is not before ${END}`);
      return { type: 'Feature', properties, geometry: { type: 'Point', coordinates: [lon, lat] } };
    });
    if (new Set(rows.map((r) => r.id)).size !== rows.length) throw new Error('duplicate event id');
    features.sort(
      (a, b) =>
        Date.parse(a.properties.time) - Date.parse(b.properties.time) || (a.properties.id < b.properties.id ? -1 : 1),
    );
    const text = JSON.stringify({ type: 'FeatureCollection', attribution: CREDIT, licence: LICENCE, features });
    return {
      areas: [],
      observations: [],
      evidence: [],
      layers: [{ name: 'earthquakes', features: features.length, text }],
    };
  },
};
