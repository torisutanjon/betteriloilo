import type { Places } from './places.ts';

export type LayerId = 'grid' | 'units' | 'city' | 'unit-lines' | 'city-line' | 'labels';
export type SceneId = 'where' | 'discover' | 'people';
export type Scene = {
  id: SceneId;
  datasetIds: ('boundaries' | 'population-2024')[];
  camera: { bounds: [[number, number], [number, number]]; zoomBy: number; pitch: number; bearing: number };
  layers: LayerId[];
  metric: 'population' | null;
};
export type Status = 'available' | 'unpublished' | 'missing' | 'pending';

const ILOILO: Scene['camera']['bounds'] = [
  [122.01, 10.46],
  [123.36, 11.64],
];
export const DURATION = 2500;
const CLOSE: LayerId[] = ['units', 'city', 'unit-lines', 'city-line', 'labels'];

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
    camera: { bounds: ILOILO, zoomBy: -0.3, pitch: 45, bearing: 0 },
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
];

export type ResolvedScene = Scene & {
  status: Status;
  note: string | null;
  sources: { title: string; period: string; organization: string; url: string; credit: string }[];
};

export function resolveScenes(places: Places): ResolvedScene[] {
  const byId = { boundaries: places.dataset, 'population-2024': places.population };
  return scenes.map((scene) => {
    const datasets = scene.datasetIds.map((id) => byId[id]);
    const present = datasets.filter((d) => d !== null);
    const closed = present.find((d) => d.rights.status !== 'permitted');
    let status: Status = scene.metric === null ? 'available' : 'pending';
    if (present.length < datasets.length) status = 'missing';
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
