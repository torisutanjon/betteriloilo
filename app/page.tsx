import Link from 'next/link';
import type { ReactElement } from 'react';
import { readBudget } from '../lib/budget.ts';
import { enactedCounts, lineCounts, readInfrastructure } from '../lib/infrastructure.ts';
import { readPlaces } from '../lib/places.ts';
import { en } from '../lib/strings.ts';
import { dataDir } from '../pipeline/store.ts';
import { Provenance } from './provenance.tsx';
import { Story } from './story.tsx';

export default function Home(): ReactElement {
  const places = readPlaces(dataDir);
  const budget = readBudget(dataDir);
  const infrastructure = readInfrastructure(dataDir);
  return (
    <main>
      <h1>BetterIloilo</h1>
      <p>Making public data about Iloilo Province and Iloilo City easier to find and check.</p>
      <p>This site is in development.</p>
      <p>This is not an official government website. It is not endorsed by BetterGov.</p>
      {places && (
        <Story
          places={places}
          datasets={budget?.datasets}
          counts={infrastructure && enactedCounts(infrastructure.projects, infrastructure.places.areas)}
          lines={budget && lineCounts(budget.lines)}
        />
      )}
      <p>
        <Link href="/places/">{en.homePlaces}</Link>
      </p>
      <p>
        <Link href="/map/">{en.homeMap}</Link>
      </p>
      <p>
        <Link href="/data/">Browse the data catalog and downloads</Link>
      </p>
      <Provenance places={places} />
    </main>
  );
}
