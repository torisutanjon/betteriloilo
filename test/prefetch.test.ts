import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

test('no link prefetches the page behind it', () => {
  const app = new URL('../app/', import.meta.url).pathname;
  const missing = readdirSync(app, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx'))
    .flatMap((file) =>
      readFileSync(join(app, file), 'utf8')
        .split(/<Link\b/)
        .slice(1)
        .filter((link) => !link.split('</Link>')[0].includes('prefetch={false}'))
        .map((link) => `${file}: <Link${link.split('\n')[0]}`),
    );
  assert.deepEqual(missing, []);
});
