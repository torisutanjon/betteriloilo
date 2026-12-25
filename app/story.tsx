import type { ReactElement } from 'react';
import { mapPaths } from '../lib/places.ts';
import type { Places } from '../lib/places.ts';
import { resolveScenes } from '../lib/story.ts';
import { en } from '../lib/strings.ts';
import { StoryMap } from './story-map.tsx';

export function Story({ places }: { places: Places }): ReactElement {
  const resolved = resolveScenes(places);
  const map = mapPaths(places.units);
  return (
    <div className="story">
      <StoryMap scenes={resolved.map(({ id, camera, layers }) => ({ id, camera, layers }))}>
        <svg className="map" viewBox={map.viewBox} role="img" aria-label={en.story.overview}>
          {map.paths.map((p) => (
            <path key={p.psgc} d={p.d} className={p.type === 'highly_urbanized_city' ? 'city' : undefined} />
          ))}
        </svg>
      </StoryMap>
      {resolved.map(({ id, status, note, sources }) => {
        const { title, text, legend, limits } = en.story.scenes[id];
        return (
          <section key={id} id={id} aria-labelledby={`${id}-title`} className="chapter">
            <div className="card">
              <h2 id={`${id}-title`}>{title}</h2>
              <p>{text}</p>
              <p>{legend}</p>
              <p>{limits}</p>
              {status !== 'available' && (
                <p>{status === 'unpublished' ? en.notPublished(note) : en.story.status[status]}</p>
              )}
              <h3>{en.source}</h3>
              <ul>
                {sources.map((s) => (
                  <li key={`${s.title} ${s.url}`}>
                    {s.title}. {en.period}: {s.period}. <a href={s.url}>{s.organization}</a>. {en.credit}: {s.credit}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </div>
  );
}
