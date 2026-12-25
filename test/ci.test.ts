import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const yml = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');

test('CI runs every quality gate', () => {
  for (const run of ['yarn install --frozen-lockfile', 'yarn lint', 'yarn typecheck', 'yarn test']) {
    assert.match(yml, new RegExp(`run: ${run}$`, 'm'));
  }
  assert.match(yml, /uses: actions\/dependency-review-action@/);
  assert.match(yml, /fail-on-severity: high$/m);
  assert.match(yml, /working-directory: prototype\s+run: yarn install --frozen-lockfile && yarn test && yarn lint$/m);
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
