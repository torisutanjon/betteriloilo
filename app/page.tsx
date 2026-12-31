import Link from 'next/link';
import type { ReactElement } from 'react';
import { readBudget } from '../lib/budget.ts';
import { readFacilities } from '../lib/facilities.ts';
import { enactedCounts, lineCounts, readInfrastructure } from '../lib/infrastructure.ts';
import { readLayers } from '../lib/layers.ts';
import { mapPaths, readPlaces } from '../lib/places.ts';
import { en } from '../lib/strings.ts';
import { LATEST } from '../lib/town.ts';
import { townTotals } from '../lib/totals.ts';
import { Project } from '../pipeline/adapters/irrigation.ts';
import { FACILITIES } from '../pipeline/adapters/osm.ts';
import { dataDir, readLive } from '../pipeline/store.ts';
import { Provenance } from './provenance.tsx';
import { Relief } from './relief.tsx';
import { Story } from './story.tsx';

export default function Home(): ReactElement {
  const places = readPlaces(dataDir);
  const budget = readBudget(dataDir);
  const infrastructure = readInfrastructure(dataDir);
  const irrigation = readLayers(dataDir, 'irrigation', Project);
  const byMunicipality = new Map<string, number>();
  for (const { properties } of irrigation?.layers['irrigation-projects'] ?? [])
    byMunicipality.set(properties.municipality, (byMunicipality.get(properties.municipality) ?? 0) + 1);
  const facilities = readFacilities(dataDir)?.facilities;
  // Without budget data the hero draws the land alone.
  const totals =
    places && budget?.datasets.some((d) => d.id === 'budget-gaa') ? townTotals(places, budget.lines) : {};
  const latest = Object.fromEntries(Object.entries(totals).map(([psgc, years]) => [psgc, years[LATEST]]));
  return (
    <main>
      <div className="hero">
        <div className="hero-text">
          <h1>BetterIloilo</h1>
          <p className="hero-lead">{en.hero.lead}</p>
          {places && mapPaths(places.units).paths.length > 0 && (
            <p>
              <Link href="/map/" className="hero-button" prefetch={false}>
                {en.homeMap}
              </Link>
            </p>
          )}
          <p className="hero-fine">{en.hero.development}</p>
          <p className="hero-fine">{en.hero.unofficial}</p>
        </div>
        {places && <Relief places={places} totals={latest} />}
      </div>
      {places && (
        <Story
          places={places}
          datasets={readLive(dataDir)?.datasets}
          counts={infrastructure && enactedCounts(infrastructure.projects, infrastructure.places.areas)}
          lines={budget && lineCounts(budget.lines)}
          services={
            facilities
              ? FACILITIES.map((c) => ({
                  name: en.facilities.categories[c],
                  count: facilities.filter((f) => f.category === c).length,
                }))
              : null
          }
          irrigation={
            irrigation &&
            [...byMunicipality]
              .map(([name, count]) => ({ name, count }))
              .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
          }
        />
      )}
      <p className="home-links">
        <Link href="/places/" prefetch={false}>{en.homePlaces}</Link>
        <Link href="/data/" prefetch={false}>Browse the data catalog and downloads</Link>
      </p>
      <Provenance places={places} />
    </main>
  );
}
