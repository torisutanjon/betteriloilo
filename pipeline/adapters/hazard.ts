import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { tiles } from '../pmtiles.ts';
import type { Adapter, Raw } from '../types.ts';

const REVISION = '3820095a7e40b6bc852390d43a8c6d368d6fe081';
const DATASET = 'https://huggingface.co/datasets/bettergovph/project-noah-hazard-maps';
const LICENCE = 'ODbL 1.0';
const CREDIT = 'Project NOAH and contributors; PMTiles packaging by BetterGov.ph';
const ZOOM = 10;
// The zoom 10 tiles around Iloilo.
const [WEST, EAST, NORTH, SOUTH] = [858, 862, 478, 482];

type Hazard = {
  id: 'flood-100yr' | 'landslide' | 'storm-surge-ssa4';
  // Name of the archive and of the layer inside its tiles.
  file: string;
  // Property holding the level: 1 low, 2 medium, 3 high.
  property: string;
  // The header with its directories, then the zoom 10 data around Iloilo: byte range and sha256.
  parts: [string, string][];
};

export const HAZARDS: Hazard[] = [
  {
    id: 'flood-100yr',
    file: 'flood_100yr',
    property: 'Var',
    parts: [
      ['0-117560', '569efe93e521121b1c4ce8930b377e228b7a38ec2bd38cd36c27cbb3db29b7c5'],
      ['89193115-93143106', '1171610f04e2429a357caf43c4b0437749bdc933d6fe45d6a491022ee06684a3'],
      ['165504449-165642418', '0c4f9cfd0315777f95e00d10b855b9e12f4d0f5c9e7500a83674063f1a9eaa1b'],
      ['166427341-172119163', 'cdaa6c58d310cdcf3a138d6f5779191a062ebb34185b0ac3d03e245a18a1b15e'],
    ],
  },
  {
    id: 'landslide',
    file: 'landslide',
    property: 'HAZ',
    parts: [
      ['0-184991', '0fa2aedf95edc8800b75b3b633f1505bcc84fa2513dba4a4ecfac909d80262fb'],
      ['136108886-137931327', 'aeb2b2d81a8af66c793949be832db4ad9c4652d358a9e24970c6d7839384731b'],
      ['139062122-143487787', '6469ddffbfb39b0fedd455895ffc0aeab7c27bf7fe14a00de379679a3f8e3609'],
      ['333030674-334197844', 'e5f139f9170aefc2a87c4282352ee6f492d3067f7c193049ff8d29ffe45951ac'],
      ['335338578-339762028', '0b0be7459897fd9cd7694cab2524f52bbfead2a3fa03788e94e8d54f963259a0'],
      ['341701738-343907934', 'dfa406767427b6a86ce0b52a7f73b68207a5d9a52aef45cfc0c7b519415e09d7'],
    ],
  },
  {
    id: 'storm-surge-ssa4',
    file: 'storm_surge_ssa4',
    property: 'HAZ',
    parts: [
      ['0-56001', '7b15ec32c863a4a39faa89a85bcf541af8980fa931ca2e39c2524d03392634b8'],
      ['7355765-7647685', 'ce774b1c2aac32e80803297071934a6869d5e0d1fcfdcc6727eaa640edaff8cf'],
      ['12078637-12390664', '98721ac341b706eed478e9d6b9340f8618bcfcbae4020f8ebb3ba8ba9488b106'],
    ],
  },
];

export type Row = { name: string; features: number; body: Buffer };

// Throws on a tile without the layer, or with a level outside 1 to 3: the map would leave it blank.
function count(body: Buffer, { file, property }: Hazard): number {
  const layer = new VectorTile(new PbfReader(body)).layers[file];
  if (!layer) throw new Error(`no "${file}" layer in a tile`);
  for (let i = 0; i < layer.length; i++) {
    const level = layer.feature(i).properties[property];
    if (level !== 1 && level !== 2 && level !== 3) throw new Error(`${file}: unknown level ${String(level)}`);
  }
  return layer.length;
}

function read(raws: Raw[], hazard: Hazard): Row[] {
  const own = raws.filter((r) => r.url.includes(`/${hazard.file}.pmtiles#`));
  const found: Row[] = [];
  if (own.length > 1)
    for (const { x, y, body } of tiles(own, ZOOM))
      if (x >= WEST && x <= EAST && y >= NORTH && y <= SOUTH)
        found.push({ name: `${hazard.id}-${ZOOM}-${x}-${y}`, features: count(body, hazard), body });
  if (found.length === 0) throw new Error(`no tiles for ${hazard.file}`);
  return found.toSorted((a, b) => (a.name < b.name ? -1 : 1));
}

export const hazards: Adapter<Row> = {
  id: 'hazards',
  title: 'Flood, landslide and storm surge hazard maps around Iloilo (Project NOAH)',
  source: {
    id: 'noah',
    organization: 'Project NOAH (packaged by BetterGov.ph)',
    landingUrl: DATASET,
    termsUrl: `${DATASET}/blob/${REVISION}/NOAH_License.pdf`,
    access: 'download',
    status: 'verified',
    cadence: null,
  },
  rights: { status: 'permitted', licence: LICENCE, attribution: CREDIT, note: null },
  period: '2026-04',
  coverage: '100-year flood, landslide and storm surge advisory 4 hazard, zoom 10 map tiles around Iloilo',
  gaps: [
    'Modelled hazard, not a forecast or a warning, and not for judging a single building or site',
    'A blank area does not mean safe',
    'No evacuation data',
    'The period is the date of the packaging (2026-04-11): the source does not date each model',
    'Zoom 10 tiles are generalised: small patches can be merged or lost',
    'The tiles are rectangles and also hold land outside Iloilo',
    'Records are polygons as cut into tiles, not places: do not count or measure them',
  ],
  maxDrift: 0,

  discover: () =>
    HAZARDS.flatMap(({ file, parts }) =>
      parts.map(([range, sha256]) => ({
        url: `${DATASET}/resolve/${REVISION}/PMTiles/layers/${file}.pmtiles#bytes=${range}`,
        served: 'application/octet-stream',
        mime: 'application/vnd.pmtiles',
        sha256,
        upstreamRevision: REVISION,
        published: '2026-04-11',
        maxBytes: 6_000_000,
      })),
    ),

  parse: (raws) => HAZARDS.flatMap((hazard) => read(raws, hazard)),

  normalize: (rows) => ({
    areas: [],
    observations: [],
    evidence: [],
    layers: rows.map(({ name, features, body }) => ({
      name,
      features,
      text: body,
      mime: 'application/vnd.mapbox-vector-tile',
    })),
  }),
};
