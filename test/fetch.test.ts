import assert from 'node:assert/strict';
import test from 'node:test';
import { checkUrl, download } from '../pipeline/fetch.ts';
import type { Net } from '../pipeline/fetch.ts';
import type { Target } from '../pipeline/types.ts';

// Synthetic hosts and fake fetch/sleep: nothing here touches the network.
const prefix = 'https://raw.example.org/org/repo/';
const target: Target = {
  url: `${prefix}a.csv`,
  served: 'text/csv',
  mime: 'text/csv',
  sha256: null,
  upstreamRevision: null,
  published: null,
  maxBytes: 10,
};

type Fake = Net & { calls: { url: string; init: RequestInit }[]; sleeps: number[] };

const fake = (responses: (Response | Error)[], intervalMs = 0, allowed = prefix): Fake => {
  const calls: Fake['calls'] = [];
  const sleeps: number[] = [];
  return {
    allow: [{ prefix: allowed, intervalMs }],
    calls,
    sleeps,
    fetch: async (input, init) => {
      calls.push({ url: String(input), init: init ?? {} });
      const next = responses.shift();
      if (next === undefined) throw new Error('unexpected request');
      if (next instanceof Error) throw next;
      return next;
    },
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  };
};

const csv = (body = 'a,b', headers: Record<string, string> = {}): Response =>
  new Response(body, { headers: { 'content-type': 'text/csv; charset=utf-8', ...headers } });
const status = (code: number, headers: Record<string, string> = {}): Response =>
  new Response(null, { status: code, headers });

test('checkUrl allows only the listed https prefixes', () => {
  const allow = [{ prefix, intervalMs: 0 }];
  assert.equal(checkUrl(target.url, allow), allow[0]);
  for (const url of [
    'http://raw.example.org/org/repo/a.csv',
    'https://psa.gov.ph/a.csv',
    'https://raw.example.org/org/other/a.csv',
    `${prefix}../other/a.csv`,
    `${prefix}%2e%2e/other/a.csv`,
    'https://user:pass@raw.example.org/org/repo/a.csv',
    'https://raw.example.org:8443/org/repo/a.csv',
    `${prefix}..%2Fother/a.csv`,
    `${prefix}..%5cother/a.csv`,
  ])
    assert.throws(() => checkUrl(url, allow), url);
});

test('returns the body and etag, with identifying headers and a timeout', async () => {
  const net = fake([csv('a,b', { etag: '"v1"' })]);
  assert.deepEqual(await download(target, '"v0"', net), { body: Buffer.from('a,b'), etag: '"v1"' });
  const { init } = net.calls[0];
  const headers = new Headers(init.headers);
  assert.equal(headers.get('user-agent'), 'betteriloilo-ingest/0.1');
  assert.equal(headers.get('if-none-match'), '"v0"');
  assert.equal(init.redirect, 'manual');
  assert.ok(init.signal instanceof AbortSignal);
});

test('follows a listed redirect and never requests an unlisted one', async () => {
  const good = fake([status(302, { location: 'b.csv' }), csv()]);
  await download(target, null, good);
  assert.equal(good.calls[1].url, `${prefix}b.csv`);
  const evil = fake([status(302, { location: 'https://psa.gov.ph/a.csv' })]);
  await assert.rejects(download(target, null, evil), /not allowed/);
  assert.equal(evil.calls.length, 1);
  const loop = fake([1, 2, 3, 4].map(() => status(302, { location: 'a.csv' })));
  await assert.rejects(download(target, null, loop), /redirect/);
  assert.equal(loop.calls.length, 4);
});

test('cancels an oversize body that has no Content-Length', async () => {
  let cancelled = false;
  const body = new ReadableStream<Uint8Array>({
    pull: (controller) => controller.enqueue(new Uint8Array(8)),
    cancel: () => {
      cancelled = true;
    },
  });
  const net = fake([new Response(body, { headers: { 'content-type': 'text/csv' } })]);
  await assert.rejects(download(target, null, net), /over 10 bytes/);
  assert.equal(cancelled, true);
  assert.equal(net.calls.length, 1);
});

test('refuses the wrong Content-Type', async () => {
  const net = fake([new Response('<p>', { headers: { 'content-type': 'text/html' } })]);
  await assert.rejects(download(target, null, net), /Content-Type/);
});

test('retries network errors, 429 and 5xx up to 3 attempts', async () => {
  const net = fake([status(503), new TypeError('fetch failed'), csv()]);
  await download(target, null, net);
  assert.equal(net.calls.length, 3);
  const down = fake([status(500), status(500), status(500)]);
  await assert.rejects(download(target, null, down), /500/);
  assert.equal(down.calls.length, 3);
});

test('honours Retry-After and fails when it is over 60 s', async () => {
  const net = fake([status(429, { 'retry-after': '7' }), csv()]);
  await download(target, null, net);
  assert.deepEqual(net.sleeps, [7000]);
  const long = fake([status(429, { 'retry-after': '61' })]);
  await assert.rejects(download(target, null, long), /Retry-After/);
  assert.equal(long.calls.length, 1);
});

test('does not retry a 404', async () => {
  const net = fake([status(404)]);
  await assert.rejects(download(target, null, net), /404/);
  assert.equal(net.calls.length, 1);
});

test('waits for the per-host interval', async () => {
  const host = 'https://slow.example.org/';
  const net = fake([csv(), csv()], 5000, host);
  await download({ ...target, url: `${host}a.csv` }, null, net);
  assert.deepEqual(net.sleeps, []);
  await download({ ...target, url: `${host}b.csv` }, null, net);
  assert.equal(net.sleeps.length, 1);
  assert.ok(net.sleeps[0] > 4000 && net.sleeps[0] <= 5000);
});

test('accepts 304 only when an etag was sent', async () => {
  assert.equal(await download(target, '"v1"', fake([status(304)])), 'not-modified');
  await assert.rejects(download(target, null, fake([status(304)])), /304/);
});

test('checkUrl matches a prefix only on a path segment boundary', () => {
  const allow = [{ prefix: 'https://raw.example.org/org/repo', intervalMs: 0 }];
  assert.equal(checkUrl('https://raw.example.org/org/repo', allow), allow[0]);
  assert.equal(checkUrl('https://raw.example.org/org/repo/a.csv', allow), allow[0]);
  assert.throws(() => checkUrl('https://raw.example.org/org/repo-evil/a.csv', allow), /not allowed/);
});

test('a #bytes= URL sends Range and takes only the matching 206', async () => {
  const ranged = { ...target, url: `${prefix}a.csv#bytes=10-12` };
  const partial = (range: string): Response =>
    new Response('abc', { status: 206, headers: { 'content-type': 'text/csv', 'content-range': range } });

  const net = fake([status(302, { location: 'b.csv' }), partial('bytes 10-12/99')]);
  assert.equal(((await download(ranged, null, net)) as { body: Buffer }).body.toString(), 'abc');
  for (const { init } of net.calls) assert.equal(new Headers(init.headers).get('range'), 'bytes=10-12');

  await assert.rejects(download(ranged, null, fake([csv()])), /HTTP 200/);
  await assert.rejects(download(ranged, null, fake([partial('bytes 0-2/99')])), /Content-Range/);
  await assert.rejects(download(target, null, fake([partial('bytes 10-12/99')])), /HTTP 206/);
});
