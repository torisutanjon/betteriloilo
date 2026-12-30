import { VectorTile } from '@mapbox/vector-tile';
import type { VectorTileFeature } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { z } from 'zod';
import { tiles } from '../pmtiles.ts';
import type { Adapter, Target } from '../types.ts';
import type { Area } from '../../lib/schemas.ts';

const REVISION = '9877f819bcc719f9160e7e09bf4a9ca5ddbebf5e';
const DATASET = 'https://huggingface.co/datasets/bettergovph/ph-osm-pmtiles';
const URL_ = `${DATASET}/resolve/${REVISION}/ph_osm.pmtiles`;
const LICENCE = 'ODbL 1.0';
const CREDIT =
  '© OpenStreetMap contributors; export by the Humanitarian OpenStreetMap Team (HOT), packaged by BetterGov.ph';
const ZOOM = 12;

// The header with its directories, then the zoom 12 data around Iloilo: byte range and sha256.
const PARTS: [string, string][] = [
  ['0-411360', '8eb51ac3084195905bd442007b22da51077eb7013143cb41c1b396df1f3baaf3'],
  ['215696711-216205229', '725a7d6641c161b7e13665700b936d4084106180de54a7a6ce1fd53d2444c65b'],
  ['217123326-219815015', '8dd33cd5738da94d683c3ae6eb826bc983af9974de934b1170bee8974d394f57'],
  ['305501640-305901369', '558e1a3b9e9432ac31d0cfec6230e077ddd330e72f0cec2418186ffd63106743'],
  ['306789244-311072426', 'bf51f1f1d1403fb9a3afbbeb63258e415642dd67cd762372052630f51c9afaba'],
];

// Zoom 13 data around Iloilo, for the main roads.
const ROAD_PARTS: [string, string][] = [
  ['351466747-352029186', 'b20920c289b4fa896a0758477f938f041f1be07273ad38a607538df04f2d8bd4'],
  ['353041921-356286164', '2c44070fa1a0318032c54b43f5cd3c0cecb494f646ed4f2e0f236caa158bf2d4'],
  ['467191534-467781936', 'ba33dbdb005b093c7ddeb9175737ea9709f28c1ee3804d3f293af1125c22a76f'],
  ['468844255-472898514', '6902204f49dde54c72736c9ee7e862b5ecbe0fa1af0fdf83a37cc18199739e85'],
  ['473130917-473793381', '020b973c663b3f1ecd5c3c34798fa72a82efb2b11d50cdb51beba5a46e03c296'],
];
const ROAD_ZOOM = 13;

const SOURCE: Adapter['source'] = {
  id: 'hot-osm',
  organization: 'OpenStreetMap contributors (HOT export, packaged by BetterGov.ph)',
  landingUrl: DATASET,
  termsUrl: 'https://www.openstreetmap.org/copyright',
  access: 'download',
  status: 'verified',
  cadence: null,
};
const RIGHTS: Adapter['rights'] = { status: 'permitted', licence: LICENCE, attribution: CREDIT, note: null };

const targets = (parts: [string, string][]): Target[] =>
  parts.map(([range, sha256]) => ({
    url: `${URL_}#bytes=${range}`,
    served: 'application/octet-stream',
    mime: 'application/vnd.pmtiles',
    sha256,
    upstreamRevision: REVISION,
    published: '2026-10-13',
    maxBytes: 6_000_000,
  }));

// The Province, with Iloilo City.
const ILOILO = 'PH06030';

function areaOf(adm3: string, registry: Area[]): string {
  const areaId = adm3 === 'PH0603022' ? 'iloilo-city' : `psgc-${adm3.slice(2)}000`;
  if (!registry.some((a) => a.id === areaId)) throw new Error(`no area for "${adm3}"`);
  return areaId;
}

const collection = (name: string, features: object[]): { name: string; features: number; text: string } => ({
  name,
  features: features.length,
  text: JSON.stringify({ type: 'FeatureCollection', attribution: CREDIT, licence: LICENCE, features }),
});

const Text = z.string().trim().min(1);
// What the layer holds for one place.
export const Place = z.object({
  // Goes into a link to openstreetmap.org.
  osmId: z.string().regex(/^(node|way|relation)\/\d+$/),
  name: Text,
  kind: Text,
  areaId: Text,
});
export type Place = z.infer<typeof Place>;

export type Row = Omit<Place, 'areaId'> & { adm3: string; coordinates: [number, number]; approximate: boolean };

const TOURISM = ['museum', 'attraction', 'gallery'];
const AMENITY = ['library', 'theatre'];

function kindOf(tags: VectorTileFeature['properties']): string | null {
  const [historic, tourism, amenity] = [tags.historic, tags.tourism, tags.amenity].map((v) => String(v ?? ''));
  const listed = TOURISM.includes(tourism) ? tourism : AMENITY.includes(amenity) ? amenity : '';
  if (historic === 'yes') return listed || 'historic';
  return historic || listed || null;
}

// The point itself, or the mean of the outer ring (or line), in degrees.
function place(feature: VectorTileFeature, x: number, y: number): [number, number] {
  const [ring] = feature.loadGeometry();
  // A polygon ring ends where it starts.
  const points = feature.type === 3 ? ring.slice(0, -1) : ring;
  const mean = (of: 'x' | 'y'): number => points.reduce((sum, p) => sum + p[of], 0) / points.length / feature.extent;
  const size = 2 ** ZOOM;
  const lon = ((x + mean('x')) / size) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + mean('y'))) / size))) * 180) / Math.PI;
  return [Math.round(lon * 1e6) / 1e6, Math.round(lat * 1e6) / 1e6];
}

// One point per place, ordered by id.
function pointFeatures(rows: Row[], registry: Area[]): object[] {
  return rows
    .toSorted((a, b) => (a.osmId < b.osmId ? -1 : 1))
    .map(({ adm3, coordinates, approximate, ...row }) => {
      const geometry = { type: 'Point', coordinates, ...(approximate && { approximate }) };
      return { type: 'Feature', properties: Place.parse({ ...row, areaId: areaOf(adm3, registry) }), geometry };
    });
}

export const culture: Adapter<Row> = {
  id: 'culture',
  title: 'Attractions and heritage sites in Iloilo mapped in OpenStreetMap',
  source: SOURCE,
  rights: RIGHTS,
  areasFrom: 'boundaries',
  period: '2026-10',
  coverage: 'Named attractions, heritage sites, libraries and theatres in Iloilo Province and Iloilo City',
  gaps: [
    'Volunteer-mapped: not an official list, and not checked on the ground by this project',
    'DOT and NHCP lists are not used, so a site missing here may still be a declared one',
    'Only what OpenStreetMap volunteers have mapped and named: missing places are not evidence that there are none',
    'Each place is one point; for a mapped area it is an approximate centre',
    'Export of 2026-10-13: later OpenStreetMap edits are not included',
  ],
  maxDrift: 0,

  discover: () => targets(PARTS),

  parse(raws) {
    const found = new Map<string, Row>();
    for (const { x, y, body } of tiles(raws, ZOOM)) {
      const layer = new VectorTile(new PbfReader(body)).layers.cultural_places;
      for (let i = 0; i < (layer?.length ?? 0); i++) {
        const feature = layer.feature(i);
        const tags = feature.properties;
        const kind = kindOf(tags);
        const name = String(tags.name ?? '').trim();
        const osmId = String(tags.id);
        if (tags.adm2_pcode !== ILOILO || !name || kind === null || found.has(osmId)) continue;
        found.set(osmId, {
          osmId,
          name,
          kind,
          adm3: String(tags.adm3_pcode),
          coordinates: place(feature, x, y),
          approximate: feature.type !== 1,
        });
      }
    }
    return [...found.values()];
  },

  normalize(rows, _snapshots, registry = []) {
    const features = pointFeatures(rows, registry);
    return { areas: [], observations: [], evidence: [], layers: [collection('culture-places', features)] };
  },
};

const HIGHWAYS = ['trunk', 'primary', 'secondary', 'tertiary'] as const;

// What the layer holds for one road: every line of that class and name.
export const Road = z.object({ highway: z.enum(HIGHWAYS), name: Text.optional() });
export type Road = z.infer<typeof Road>;

type TransportRow = { terminal: Row } | { road: Road; lines: [number, number][][] };

// The layers that hold terminals, and what counts in each.
const TERMINALS: [string, (tags: VectorTileFeature['properties']) => boolean, string][] = [
  ['points_of_interest', (tags) => tags.amenity === 'bus_station', 'bus station'],
  ['sea_ports', () => true, 'port or ferry'],
  ['airports', (tags) => tags.aeroway === 'aerodrome', 'aerodrome'],
];

const fiveDecimals = ([lon, lat]: number[]): [number, number] => [
  Math.round(lon * 1e5) / 1e5,
  Math.round(lat * 1e5) / 1e5,
];

export const transport: Adapter<TransportRow> = {
  id: 'transport',
  title: 'Transport terminals and main roads in Iloilo mapped in OpenStreetMap',
  source: SOURCE,
  rights: RIGHTS,
  areasFrom: 'boundaries',
  period: '2026-10',
  coverage: 'Bus stations, ports, ferry terminals, aerodromes and main roads in Iloilo Province and Iloilo City',
  gaps: [
    'Volunteer-mapped: not an official list, and not checked on the ground by this project',
    'No routes, schedules or fares',
    'Iloilo International Airport is missing from the source export',
    'LTFRB route data, Local Public Transport Route Plans and SafeTravelPH are not used',
    'One facility can appear more than once, when it is mapped as more than one feature',
    'Each terminal is one point; for a mapped area it is an approximate centre',
    'Road lines are cut at tile edges: do not count or measure them',
    'Export of 2026-10-13: later OpenStreetMap edits are not included',
  ],
  maxDrift: 0,

  discover: () => targets([...PARTS, ...ROAD_PARTS]),

  parse(raws) {
    const terminals = new Map<string, TransportRow>();
    for (const { x, y, body } of tiles(raws, ZOOM)) {
      const { layers } = new VectorTile(new PbfReader(body));
      for (const [layer, counts, kind] of TERMINALS)
        for (let i = 0; i < (layers[layer]?.length ?? 0); i++) {
          const feature = layers[layer].feature(i);
          const tags = feature.properties;
          const osmId = String(tags.id);
          if (tags.adm2_pcode !== ILOILO || !counts(tags) || terminals.has(osmId)) continue;
          terminals.set(osmId, {
            terminal: {
              osmId,
              name: String(tags.name ?? '').trim() || 'Unnamed',
              kind,
              adm3: String(tags.adm3_pcode),
              coordinates: place(feature, x, y),
              approximate: feature.type !== 1,
            },
          });
        }
    }

    const roads = new Map<string, { road: Road; lines: [number, number][][] }>();
    for (const { x, y, body } of tiles(raws, ROAD_ZOOM)) {
      const layer = new VectorTile(new PbfReader(body)).layers.roads;
      for (let i = 0; i < (layer?.length ?? 0); i++) {
        const feature = layer.feature(i);
        const tags = feature.properties;
        const highway = HIGHWAYS.find((h) => h === tags.highway);
        if (tags.adm2_pcode !== ILOILO || !highway || feature.type !== 2) continue;
        const name = String(tags.name ?? '').trim();
        const key = `${highway} ${name}`;
        const found = roads.get(key) ?? { road: { highway, ...(name && { name }) }, lines: [] };
        roads.set(key, found);
        const { geometry } = feature.toGeoJSON(x, y, ROAD_ZOOM);
        const lines =
          geometry.type === 'LineString'
            ? [geometry.coordinates]
            : geometry.type === 'MultiLineString'
              ? geometry.coordinates
              : [];
        found.lines.push(...lines.map((line) => line.map(fiveDecimals)));
      }
    }
    return [...terminals.values(), ...[...roads].toSorted(([a], [b]) => (a < b ? -1 : 1)).map(([, road]) => road)];
  },

  normalize(rows, _snapshots, registry = []) {
    const terminals = pointFeatures(rows.flatMap((r) => ('terminal' in r ? [r.terminal] : [])), registry);
    const roads = rows.flatMap((r) =>
      'road' in r
        ? [{ type: 'Feature', properties: Road.parse(r.road), geometry: { type: 'MultiLineString', coordinates: r.lines } }]
        : [],
    );
    return {
      areas: [],
      observations: [],
      evidence: [],
      layers: [collection('terminals', terminals), collection('main-roads', roads)],
    };
  },
};

export const FACILITIES = ['schools', 'health', 'police', 'fire'] as const;
export type Category = (typeof FACILITIES)[number];

const AMENITIES: Record<string, Category> = {
  school: 'schools',
  kindergarten: 'schools',
  college: 'schools',
  university: 'schools',
  hospital: 'health',
  clinic: 'health',
  doctors: 'health',
  health_post: 'health',
  police: 'police',
  fire_station: 'fire',
};
const HEALTHCARE = ['hospital', 'clinic', 'health_post', 'birthing_centre', 'midwife', 'yes'];
// Village watch posts and army or police camps are not police stations.
const NOT_A_STATION = /\b(tanod|battalion)\b/i;

type FacilityRow = Row & { category: Category };
type Found = { category: Category; kind: string } | null;

// Each layer that holds facilities, and what a feature there counts as.
const FACILITY_LAYERS: [string, (tags: VectorTileFeature['properties']) => Found][] = [
  [
    'points_of_interest',
    (tags) => {
      const kind = String(tags.amenity ?? '');
      return Object.hasOwn(AMENITIES, kind) ? { category: AMENITIES[kind], kind } : null;
    },
  ],
  // With an amenity it is judged as a point of interest.
  [
    'health_facilities',
    (tags) => {
      const kind = String(tags.healthcare ?? '');
      if (tags.amenity || !HEALTHCARE.includes(kind)) return null;
      return { category: 'health', kind: kind === 'yes' ? 'health_facility' : kind };
    },
  ],
];

export const facilities: Adapter<FacilityRow> = {
  id: 'facilities',
  title: 'Schools, health facilities, police and fire stations in Iloilo mapped in OpenStreetMap',
  source: SOURCE,
  rights: RIGHTS,
  areasFrom: 'boundaries',
  period: '2026-10',
  coverage: 'Schools, health facilities, police and fire stations in Iloilo Province and Iloilo City',
  gaps: [
    'Volunteer-mapped: not an official list, and not checked on the ground by this project',
    'Public and private facilities are mixed and not told apart',
    'Only what OpenStreetMap volunteers have mapped: a missing place is not evidence that there is none',
    'One facility can appear more than once, when it is mapped as more than one feature',
    'Day care centres are sometimes tagged as schools',
    'Pharmacies, dentists, laboratories, tanod outposts and evacuation centres are left out',
    'Each facility is one point; for a mapped area it is an approximate centre',
    'Export of 2026-10-13: later OpenStreetMap edits are not included',
  ],
  maxDrift: 0,

  discover: () => targets(PARTS),

  parse(raws) {
    const found = new Map<string, FacilityRow>();
    for (const { x, y, body } of tiles(raws, ZOOM)) {
      const { layers } = new VectorTile(new PbfReader(body));
      for (const [layer, facilityOf] of FACILITY_LAYERS)
        for (let i = 0; i < (layers[layer]?.length ?? 0); i++) {
          const feature = layers[layer].feature(i);
          const tags = feature.properties;
          const osmId = String(tags.id);
          const facility = facilityOf(tags);
          if (tags.adm2_pcode !== ILOILO || !facility || found.has(osmId)) continue;
          const name = String(tags.name ?? '').trim() || 'Unnamed';
          if (facility.category === 'police' && NOT_A_STATION.test(name)) continue;
          found.set(osmId, {
            osmId,
            name,
            ...facility,
            adm3: String(tags.adm3_pcode),
            coordinates: place(feature, x, y),
            approximate: feature.type !== 1,
          });
        }
    }
    return [...found.values()];
  },

  normalize(rows, _snapshots, registry = []) {
    // A layer must hold at least one feature.
    const layers = FACILITIES.flatMap((name) => {
      const features = pointFeatures(rows.filter((r) => r.category === name), registry);
      return features.length > 0 ? [collection(name, features)] : [];
    });
    return { areas: [], observations: [], evidence: [], layers };
  },
};
