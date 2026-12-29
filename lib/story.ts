import type { Places } from './places.ts';
import type { Release } from './schemas.ts';

export type LayerId = 'grid' | 'units' | 'city' | 'records' | 'unit-lines' | 'city-line' | 'labels';
export type SceneId = 'where' | 'discover' | 'people' | 'money' | 'building' | 'contracts' | 'services' | 'economy' | 'risk' | 'explore';
type DatasetId = 'boundaries' | 'population-2024' | 'budget-gaa' | 'budget-2027-proposed' | 'facilities' | 'irrigation' | 'hazards';
export type Scene = {
  id: SceneId;
  datasetIds: DatasetId[];
  camera: { bounds: [[number, number], [number, number]]; zoomBy: number; pitch: number; bearing: number };
  layers: LayerId[];
  metric: 'population' | 'lines' | 'records' | 'awards' | 'projects' | null;
};
export type Status = 'available' | 'unpublished' | 'missing' | 'pending';

const ILOILO: Scene['camera']['bounds'] = [
  [122.01, 10.46],
  [123.36, 11.64],
];
export const DURATION = 2500;
const CLOSE: LayerId[] = ['units', 'city', 'unit-lines', 'city-line', 'labels'];
const CLOSE_CAMERA: Scene['camera'] = { bounds: ILOILO, zoomBy: -0.3, pitch: 45, bearing: 0 };

// Map classes for record counts, lowest first.
export const CLASSES: { min: number; label: string; color: string }[] = [
  { min: 0, label: '0', color: '#123a86' },
  { min: 1, label: '1-49', color: '#C9574F' },
  { min: 50, label: '50-99', color: '#E07A3F' },
  { min: 100, label: '100-199', color: '#F2A93B' },
  { min: 200, label: '200+', color: '#FFE08A' },
];

export const colorOf = (n: number): string => CLASSES.reduce((color, c) => (n >= c.min ? c.color : color), '');

export const scenes: Scene[] = [
  {
    id: 'where',
    datasetIds: ['boundaries'],
    camera: { bounds: ILOILO, zoomBy: -5.5, pitch: 0, bearing: 0 },
    layers: ['grid', 'units', 'city'],
    metric: null,
  },
  {
    id: 'discover',
    datasetIds: ['boundaries'],
    camera: CLOSE_CAMERA,
    layers: CLOSE,
    metric: null,
  },
  {
    id: 'people',
    datasetIds: ['boundaries', 'population-2024'],
    camera: { bounds: ILOILO, zoomBy: -0.3, pitch: 55, bearing: -20 },
    layers: CLOSE,
    metric: 'population',
  },
  {
    id: 'money',
    datasetIds: ['boundaries', 'budget-gaa', 'budget-2027-proposed'],
    camera: CLOSE_CAMERA,
    layers: CLOSE,
    metric: 'lines',
  },
  {
    id: 'building',
    datasetIds: ['boundaries', 'budget-gaa'],
    camera: CLOSE_CAMERA,
    layers: [...CLOSE, 'records'],
    metric: 'records',
  },
  {
    id: 'contracts',
    datasetIds: [],
    camera: CLOSE_CAMERA,
    layers: CLOSE,
    metric: 'awards',
  },
  {
    id: 'services',
    datasetIds: ['facilities'],
    camera: CLOSE_CAMERA,
    layers: CLOSE,
    metric: null,
  },
  {
    id: 'economy',
    datasetIds: ['boundaries', 'irrigation'],
    camera: CLOSE_CAMERA,
    layers: CLOSE,
    metric: 'projects',
  },
  {
    id: 'risk',
    datasetIds: ['boundaries', 'hazards'],
    camera: CLOSE_CAMERA,
    layers: CLOSE,
    metric: null,
  },
  {
    id: 'explore',
    datasetIds: ['boundaries'],
    camera: CLOSE_CAMERA,
    layers: CLOSE,
    metric: null,
  },
];

export type ResolvedScene = Scene & {
  status: Status;
  note: string | null;
  sources: { title: string; period: string; organization: string; url: string; credit: string }[];
};

export function resolveScenes(places: Places, datasets?: Release['datasets']): ResolvedScene[] {
  const find = (id: DatasetId): Places['population'] => {
    if (id === 'boundaries') return places.dataset;
    if (id === 'population-2024') return places.population;
    return datasets?.find((d) => d.id === id) ?? null;
  };
  return scenes.map((scene) => {
    const datasets = scene.datasetIds.map(find);
    const present = datasets.filter((d) => d !== null);
    const closed = present.find((d) => d.rights.status !== 'permitted');
    let status: Status = scene.metric === 'population' ? 'pending' : 'available';
    // No procurement dataset exists, so awards are always missing.
    if (present.length < datasets.length || scene.metric === 'awards') status = 'missing';
    else if (closed) status = 'unpublished';
    return {
      ...scene,
      status,
      note: status === 'unpublished' ? (closed?.rights.note ?? null) : null,
      sources: present.flatMap((d) =>
        d.sources.map((s) => ({
          title: d.title,
          period: d.period,
          organization: s.organization,
          url: s.landingUrl,
          credit: d.rights.attribution,
        })),
      ),
    };
  });
}
