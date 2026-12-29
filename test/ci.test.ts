import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const yml = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');

const data = readFileSync(new URL('../.github/workflows/data.yml', import.meta.url), 'utf8');
const pins = (text: string): string[] => [...text.matchAll(/\buses:\s*(\S+)/g)].map((m) => m[1]);
// The body of every run: key, block or single line.
const runs = [...data.matchAll(/^( +)(?:- )?run: (\|\n(?:(?:\1 .*)?\n)+|.*)/gm)].map((m) => m[2]).join('\n');

test('the data workflow is pinned, least-privilege and never runs for pull requests', () => {
  const uses = pins(data);
  assert.ok(uses.length > 0);
  for (const ref of uses) assert.ok(pins(yml).includes(ref), ref);
  assert.match(data, /^permissions:\n  contents: write$/m);
  assert.equal(data.match(/: write\b/g)?.length, 1);
  assert.doesNotMatch(data, /write-all|pull_request|secrets\./);
  assert.match(data, /persist-credentials: false/);
  assert.match(data, /^concurrency:\n  group: data\n  cancel-in-progress: false$/m);
  assert.match(data, /if: github\.repository == 'torisutanjon\/betteriloilo'$/m);
});

test('the data workflow keeps inputs out of scripts and guards its state', () => {
  assert.match(runs, /node pipeline\/cli\.ts rollback/);
  assert.doesNotMatch(runs, /\$\{\{/);
  assert.match(runs, /ingest --scheduled --accept "\$ACCEPT"/);
  assert.match(runs, /\^\[a-f0-9\]\{64\}\$/);
  assert.match(runs, /"\$BOOTSTRAP" = true/);
  assert.match(runs, /data\/raw\/psgc-mirror/);
  assert.match(runs, /population-2024\.json/);
  assert.doesNotMatch(runs, /--clobber/);
  assert.ok(runs.indexOf('gh release upload') < runs.indexOf('-X DELETE'));
});

test('CI runs every quality gate', () => {
  for (const run of ['yarn install --frozen-lockfile --ignore-scripts', 'yarn lint', 'yarn typecheck', 'yarn test']) {
    assert.match(yml, new RegExp(`run: ${run}$`, 'm'));
  }
  assert.match(yml, /uses: actions\/dependency-review-action@/);
  assert.match(yml, /fail-on-severity: high$/m);
  assert.match(yml, /working-directory: prototype\s+run: yarn install --frozen-lockfile --ignore-scripts && yarn test && yarn lint$/m);
});

test('CI stays least-privilege and pinned', () => {
  assert.match(yml, /^permissions:\n  contents: read$/m);
  assert.doesNotMatch(yml, /: write\b|write-all/);
  assert.doesNotMatch(yml, /pull_request_target/);
  assert.doesNotMatch(yml, /secrets\./);
  const uses = [...yml.matchAll(/\buses:\s*(\S+)/g)].map((m) => m[1]);
  assert.ok(uses.length > 0);
  for (const ref of uses) assert.match(ref, /@[0-9a-f]{40}$/);
});

test('installs run no package scripts and CI covers develop', () => {
  assert.match(data, /run: yarn install --frozen-lockfile --ignore-scripts --production$/m);
  assert.doesNotMatch(yml + data, /yarn install(?![^\n&]*--ignore-scripts)/);
  assert.match(yml, /^  push:\n    branches: \[main, develop\]$/m);
});

test('the data workflow refuses to upload a dataset without permitted rights', () => {
  assert.match(runs, /all\(\.\[\]\.datasets\[\]; \.rights\.status == "permitted"\)/);
  assert.ok(runs.indexOf('.rights.status') < runs.indexOf('tar -czf'));
});

test('Dependabot watches actions and both npm projects, after a cooldown', () => {
  const bot = readFileSync(new URL('../.github/dependabot.yml', import.meta.url), 'utf8');
  for (const [system, directory] of [['github-actions', '/'], ['npm', '/'], ['npm', '/prototype']])
    assert.match(bot, new RegExp(`package-ecosystem: ${system}\\n    directory: ${directory}\\n`));
  assert.equal(bot.match(/interval: weekly/g)?.length, 3);
  assert.equal(bot.match(/default-days: 7/g)?.length, 3);
});
