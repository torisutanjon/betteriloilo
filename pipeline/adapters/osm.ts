import { VectorTile } from '@mapbox/vector-tile';
import type { VectorTileFeature } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { z } from 'zod';
import { tiles } from '../pmtiles.ts';
import type { Adapter } from '../types.ts';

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

export const culture: Adapter<Row> = {
  id: 'culture',
  title: 'Attractions and heritage sites in Iloilo mapped in OpenStreetMap',
  source: {
    id: 'hot-osm',
    organization: 'OpenStreetMap contributors (HOT export, packaged by BetterGov.ph)',
    landingUrl: DATASET,
    termsUrl: 'https://www.openstreetmap.org/copyright',
    access: 'download',
    status: 'verified',
    cadence: null,
  },
  rights: { status: 'permitted', licence: LICENCE, attribution: CREDIT, note: null },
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

  discover: () =>
    PARTS.map(([range, sha256]) => ({
      url: `${URL_}#bytes=${range}`,
      served: 'application/octet-stream',
      mime: 'application/vnd.pmtiles',
      sha256,
      upstreamRevision: REVISION,
      published: '2026-10-13',
      maxBytes: 6_000_000,
    })),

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
        if (tags.adm2_pcode !== 'PH06030' || !name || kind === null || found.has(osmId)) continue;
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
    const ids = new Set(registry.map((a) => a.id));
    const features = rows
      .toSorted((a, b) => (a.osmId < b.osmId ? -1 : 1))
      .map(({ adm3, coordinates, approximate, ...row }) => {
        const areaId = adm3 === 'PH0603022' ? 'iloilo-city' : `psgc-${adm3.slice(2)}000`;
        if (!ids.has(areaId)) throw new Error(`no area for "${adm3}"`);
        const geometry = { type: 'Point', coordinates, ...(approximate && { approximate }) };
        return { type: 'Feature', properties: Place.parse({ ...row, areaId }), geometry };
      });
    const text = JSON.stringify({ type: 'FeatureCollection', attribution: CREDIT, licence: LICENCE, features });
    return {
      areas: [],
      observations: [],
      evidence: [],
      layers: [{ name: 'culture-places', features: features.length, text }],
    };
  },
};
