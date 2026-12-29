import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { corrections } from '../../lib/corrections.ts';
import { en } from '../../lib/strings.ts';

export const metadata: Metadata = { title: 'Feedback and corrections - BetterIloilo' };

const form = (name: string): string => `https://github.com/torisutanjon/betteriloilo/issues/new?template=${name}.yml`;

export default function Feedback(): ReactElement {
  const t = en.feedback;
  return (
    <main>
      <h1>{t.title}</h1>
      <ul>
        {Object.entries(t.forms).map(([name, label]) => (
          <li key={name}>
            <a href={form(name)}>{label}</a>
          </li>
        ))}
      </ul>
      <p>{t.public}</p>
      <h2>{t.moderationTitle}</h2>
      <ul>
        {t.moderation.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
      <h2>{t.corrections}</h2>
      {corrections.length === 0 ? (
        <p>{t.none}</p>
      ) : (
        <ul>
          {corrections.map((c) => (
            <li key={`${c.issue} ${c.dataset} ${c.was}`}>
              <p>{t.entry(c.date, c.dataset, c.release)}</p>
              <p>{t.change(c.was, c.now)}</p>
              <p>{c.reason}</p>
              <a href={c.issue}>{t.issue(c.dataset, c.date)}</a>
            </li>
          ))}
        </ul>
      )}
      <p>{t.history}</p>
    </main>
  );
}
