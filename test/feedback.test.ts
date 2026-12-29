import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Correction, corrections } from '../lib/corrections.ts';

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const forms = ['data-correction', 'broken-link', 'missing-dataset'];
const repo = 'https://github.com/torisutanjon/betteriloilo';
const html = (path: string): string => read(path).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');

test('each issue form requires its fields and a personal data confirmation', () => {
  for (const form of forms) {
    const yml = read(`.github/ISSUE_TEMPLATE/${form}.yml`);
    for (const id of ['subject', 'problem', 'source']) {
      assert.match(yml, new RegExp(`id: ${id}\\n(?:(?!  - type:).*\\n)*?    validations:\\n      required: true`), `${form} ${id}`);
    }
    assert.match(yml, /type: checkboxes[\s\S]*no personal data[\s\S]*required: true/, form);
  }
});

test('blank issues are off, security reports go private and pull requests have a template', () => {
  const config = read('.github/ISSUE_TEMPLATE/config.yml');
  assert.match(config, /^blank_issues_enabled: false$/m);
  assert.ok(config.includes(`url: ${repo}/security/advisories/new`));
  assert.match(read('.github/pull_request_template.md'), /issue/i);
});

test('corrections parse and are newest first', () => {
  const entry = {
    date: '2026-01-02',
    dataset: 'synthetic',
    was: 'a',
    now: 'b',
    reason: 'c',
    issue: `${repo}/issues/1`,
    release: '2026-01-02.1',
  };
  assert.ok(Correction.safeParse(entry).success);
  assert.ok(!Correction.safeParse({ ...entry, issue: 'https://example.org/issues/1' }).success);
  assert.ok(!Correction.safeParse({ ...entry, extra: 'x' }).success);
  for (const c of corrections) Correction.parse(c);
  const dates = corrections.map((c) => c.date);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('the feedback page links the three forms and states the corrections', () => {
  const page = html('out/feedback/index.html');
  for (const form of forms) assert.ok(page.includes(`href="${repo}/issues/new?template=${form}.yml"`), form);
  assert.match(page, /GitHub account/);
  assert.match(page, /personal data/);
  assert.match(page, /not overwritten/);
  if (corrections.length === 0) assert.match(page, /No corrections published yet/);
});

test('pages link to the feedback page', () => {
  assert.match(html('out/index.html'), /<nav[\s\S]*href="\/feedback\/"[\s\S]*<\/nav>/);
  for (const path of ['.fixture-out/data/index.html', '.fixture-out/places/index.html']) {
    assert.match(html(path), /href="\/feedback\/"[^>]*>Report a problem</, path);
  }
});
