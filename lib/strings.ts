import type { Area } from './schemas.ts';
import type { SceneId } from './story.ts';

// UI strings of the place pages, kept together for translation.
export const en = {
  skip: 'Skip to content',
  navLabel: 'Main',
  nav: { home: 'Home', places: 'Places', map: 'Map', data: 'Data' },
  homePlaces: 'Browse places',
  homeMap: 'See the map',
  noRelease: 'No data release is included in this build.',
  places: 'Places',
  province: 'Iloilo Province: municipalities and component city',
  city: 'City of Iloilo',
  map: 'Map',
  legend: 'Solid outline: province municipalities and component city. Dashed outline: City of Iloilo, reported separately.',
  mapList: 'Places on the map',
  search: 'Search places, including barangays',
  results: (shown: number, total: number): string => `Showing ${shown} of ${total} matching places`,
  noScript: 'Search is off without JavaScript. Browse by municipality: each place page lists its barangays.',
  types: {
    province: 'Province',
    highly_urbanized_city: 'Highly urbanized city',
    component_city: 'Component city',
    municipality: 'Municipality',
    barangay: 'Barangay',
  } satisfies Record<Area['type'], string>,
  type: 'Type',
  psgc: 'PSGC',
  partOf: 'Part of',
  contains: 'Places within',
  population: 'Population',
  notPublished: (note: string | null): string => `Not published: ${note}`,
  unavailable: 'Unavailable',
  about: 'About this data',
  coverage: 'Coverage',
  period: 'Period',
  source: 'Source',
  retrieved: 'Retrieved',
  released: 'Release date',
  limitations: 'Limitations',
  licence: 'Licence',
  credit: 'Credit',
  story: {
    skip: 'Skip the story: open the map',
    chapters: 'Chapters',
    pause: 'Pause motion',
    resume: 'Resume motion',
    overview: 'Flat map of Iloilo',
    lost: '3D map paused: graphics context lost. The flat map is shown.',
    status: {
      missing: 'This release has no data for this chapter.',
      pending: 'The data is published, but this story does not show it yet.',
    },
    scenes: {
      where: {
        title: 'Where we are',
        text: 'Iloilo is on the island of Panay, in the Western Visayas region of the Philippines.',
        legend: 'The filled shape is Iloilo. Thin lines are the grid.',
        limits:
          'Only Iloilo is drawn. Outlines of Panay and the rest of the Philippines are not in this release. The grid is latitude and longitude.',
      },
      discover: {
        title: 'Discover Iloilo',
        text: 'Iloilo Province is made up of municipalities and a component city. The City of Iloilo sits on its southern coast.',
        legend:
          'Solid outlines are the municipalities and component city of the province. The City of Iloilo has a dashed outline and is reported separately. The tilt is a camera angle, not terrain.',
        limits: 'Outlines are for orientation and do not settle any boundary.',
      },
      people: {
        title: 'People and places',
        text: 'Population describes who lives in each place, and is shown only when its source allows publication.',
        legend: 'The outlines are the same places as in the previous chapter. No values are drawn on them.',
        limits: 'The map carries no population shading or heights.',
      },
    } satisfies Record<SceneId, { title: string; text: string; legend: string; limits: string }>,
  },
};
