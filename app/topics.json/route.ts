import { z } from 'zod';
import { readBudget } from '../../lib/budget.ts';
import { readFacilities } from '../../lib/facilities.ts';
import { readInfrastructure } from '../../lib/infrastructure.ts';
import { readLayers } from '../../lib/layers.ts';
import { wordsOf } from '../../lib/search.ts';
import type { Topic } from '../../lib/search.ts';
import { en } from '../../lib/strings.ts';
import { Project } from '../../pipeline/adapters/irrigation.ts';
import { Place, Road } from '../../pipeline/adapters/osm.ts';
import { dataDir, readLive } from '../../pipeline/store.ts';

export const dynamic = 'force-static';

type Page = keyof typeof en.nav;

// Words people type that the page may not use. Every one must be true of the page. No "disease".
const ALSO: Partial<Record<Page, string>> = {
  places: 'towns municipalities barangays',
  map: '3d',
  facilities: 'schools hospitals clinics health centers police fire stations public services',
  budget: 'money funds spending pesos',
  infrastructure: 'roads bridges schools buildings construction projects dpwh public works flood control farm to market',
  agriculture: 'farms farming nia',
  culture: 'tourism tourist churches museums history',
  transport: 'buses jeepneys ferries ports highways',
  hazards: 'typhoons disasters floods baha noah',
  earthquakes: 'lindol quakes seismic magnitude epicentre',
  typhoons: 'bagyo typhoon storm path',
  data: 'downloads sources licences',
  feedback: 'contact corrections',
};

const DETAIL: Record<Page, string> = {
  home: en.hero.lead,
  places: en.province,
  map: en.mapHeading,
  facilities: en.facilities.title,
  budget: en.budget.title,
  infrastructure: en.infrastructure.title,
  agriculture: en.agriculture.title,
  culture: en.culture.title,
  transport: en.transport.title,
  hazards: en.hazards.title,
  earthquakes: en.earthquakes.title,
  typhoons: en.typhoons.title,
  data: 'Data catalog',
  about: en.aboutPage.title,
  feedback: en.feedback.title,
};

// Every string inside a value; functions are ignored.
const strings = (v: unknown): string[] => {
  if (typeof v === 'string') return [v];
  return typeof v === 'object' && v !== null ? Object.values(v).flatMap(strings) : [];
};

const text = (parts: string[]): string => [...new Set(parts.flatMap(wordsOf))].join(' ');

function pageText(): Record<Page, string[]> {
  const irrigation = readLayers(dataDir, 'irrigation', Project)?.layers['irrigation-projects'] ?? [];
  const culture = readLayers(dataDir, 'culture', Place)?.layers['culture-places'] ?? [];
  const transport = readLayers(dataDir, 'transport', z.unknown())?.layers;
  const stops = (transport?.terminals ?? []).map(({ properties }) => Place.parse(properties));
  const roads = (transport?.['main-roads'] ?? []).map(({ properties }) => Road.parse(properties));
  const named = (places: Place[]): string[] => places.flatMap((p) => [p.name, p.kind.replaceAll('_', ' ')]);
  return {
    home: strings(en.story.scenes),
    places: strings(en.places),
    map: strings(en.explorer.layers),
    facilities: [...strings(en.facilities), ...named(readFacilities(dataDir)?.facilities ?? [])],
    budget: strings(en.budget),
    infrastructure: strings(en.infrastructure),
    agriculture: [
      ...strings(en.agriculture),
      ...irrigation.flatMap(({ properties: p }) => [p.title, p.municipality]),
    ],
    culture: [...strings(en.culture), ...named(culture.map((p) => p.properties))],
    transport: [...strings(en.transport), ...named(stops), ...roads.flatMap((r) => r.name ?? [])],
    hazards: strings(en.hazards),
    earthquakes: strings(en.earthquakes),
    typhoons: strings(en.typhoons),
    data: (readLive(dataDir)?.datasets ?? []).map((d) => d.title),
    about: strings(en.aboutPage),
    feedback: strings(en.feedback),
  };
}

export function GET(): Response {
  const words = pageText();
  const pages = (Object.keys(en.nav) as Page[]).map(
    (key): Topic => ({
      name: en.nav[key],
      detail: DETAIL[key],
      href: key === 'home' ? '/' : `/${key}/`,
      also: ALSO[key],
      text: text(words[key]),
    }),
  );
  const lines = readBudget(dataDir)?.lines ?? [];
  const years = [...new Set(lines.map((l) => l.year))]
    .sort((a, b) => b.localeCompare(a))
    .map(
      (year): Topic => ({
        name: en.budget.year(year),
        detail: en.budget.title,
        href: `/budget/${year}/`,
        text: text(lines.filter((l) => l.year === year).flatMap((l) => [l.title, l.agency, l.office ?? ''])),
      }),
    );
  const data = readInfrastructure(dataDir);
  const areas = (data?.places.units ?? []).flatMap(({ properties: { psgc } }): Topic[] => {
    const area = data!.places.areas.find((a) => a.psgc.code === psgc);
    const projects = data!.projects.filter((p) => area !== undefined && p.placeIds.includes(area.id));
    if (!area || projects.length === 0) return [];
    return [
      {
        name: en.infrastructure.place(area.name),
        detail: en.infrastructure.records(projects.length),
        href: `/infrastructure/${psgc}/`,
        text: text(projects.map((p) => p.title)),
      },
    ];
  });
  return Response.json([...pages, ...years, ...areas]);
}
