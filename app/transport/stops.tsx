'use client';

import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { en } from '../../lib/strings.ts';
import { Pager, usePaged } from '../pager.tsx';

export type StopGroup = {
  area: string;
  stops: { osmId: string; name: string; kind: string; approximate?: boolean }[];
};

export function Stops({ groups }: { groups: StopGroup[] }): ReactElement {
  const all = useMemo(() => groups.flatMap((g) => g.stops), [groups]);
  const { shown, page, pages, go } = usePaged(all);
  const onPage = new Set(shown);
  return (
    <>
      {groups.map(({ area, stops }) => {
        const of = stops.filter((s) => onPage.has(s));
        return (
          of.length > 0 && (
            <section key={area}>
              <h3>{area}</h3>
              <ul>
                {of.map((s) => (
                  <li key={s.osmId}>
                    <a href={`https://www.openstreetmap.org/${s.osmId}`}>{s.name}</a> ({s.kind}
                    {s.approximate && `, ${en.culture.approximate}`})
                  </li>
                ))}
              </ul>
            </section>
          )
        );
      })}
      <Pager page={page} pages={pages} go={go} />
    </>
  );
}
