import { setTimeout as delay } from 'node:timers/promises';
import type { Target } from './types.ts';

export type Allowed = { prefix: string; intervalMs: number };
export type Net = { allow: Allowed[]; fetch?: typeof fetch; sleep?: (ms: number) => Promise<unknown> };

export function checkUrl(url: string, allow: Allowed[]): Allowed {
  const u = new URL(url);
  const match =
    u.protocol === 'https:' && !u.username && !u.password && !/%(2f|5c)/i.test(u.href)
      ? allow.find((a) => {
          const prefix = new URL(a.prefix);
          const dir = prefix.pathname.replace(/\/?$/, '/');
          return u.origin === prefix.origin && `${u.pathname}/`.startsWith(dir);
        })
      : undefined;
  if (!match) throw new Error(`URL not allowed: ${url}`);
  return match;
}

class Retry extends Error {
  wait: number | null;
  constructor(message: string, wait: number | null = null) {
    super(message);
    this.wait = wait;
  }
}

// Earliest time the next request to each host may start.
const nextAt = new Map<string, number>();

function retryAfter(header: string | null): number | null {
  if (header === null) return null;
  const ms = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now();
  return Number.isNaN(ms) ? null : Math.max(0, ms);
}

export async function download(
  t: Target,
  etag: string | null,
  net: Net,
): Promise<{ body: Buffer; etag: string | null } | 'not-modified'> {
  const send = net.fetch ?? fetch;
  const sleep = net.sleep ?? delay;
  const headers: Record<string, string> = { 'User-Agent': 'betteriloilo-ingest/0.1' };
  if (etag !== null) headers['If-None-Match'] = etag;
  // A #bytes=A-B URL asks for that part only; a server answering with the whole file is refused.
  const range = /#bytes=(\d+-\d+)$/.exec(t.url)?.[1];
  if (range !== undefined) headers.Range = `bytes=${range}`;
  const wanted = range === undefined ? 200 : 206;

  const attempt = async (): Promise<{ body: Buffer; etag: string | null } | 'not-modified'> => {
    let url = t.url;
    for (let redirects = 0; ; redirects++) {
      const { intervalMs } = checkUrl(url, net.allow);
      const { host } = new URL(url);
      const now = Date.now();
      const start = Math.max(now, nextAt.get(host) ?? 0);
      nextAt.set(host, start + intervalMs);
      if (start > now) await sleep(start - now);

      const res = await send(url, { redirect: 'manual', headers, signal: AbortSignal.timeout(60_000) }).catch(
        (error: unknown) => {
          throw new Retry(`network error for ${url}: ${String(error)}`);
        },
      );
      const type = res.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
      if (res.status !== wanted || type !== t.served) await res.body?.cancel();

      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const location = res.headers.get('location');
        if (location === null || redirects === 3) throw new Error(`bad or too many redirects at ${url}`);
        url = new URL(location, url).href;
        continue;
      }
      if (res.status === 304 && etag !== null) return 'not-modified';
      if (res.status === 429 || res.status >= 500) {
        const wait = retryAfter(res.headers.get('retry-after'));
        if (wait !== null && wait > 60_000) throw new Error(`Retry-After over 60 s from ${url}`);
        throw new Retry(`HTTP ${res.status} from ${url}`, wait);
      }
      if (res.status !== wanted) throw new Error(`HTTP ${res.status} from ${url}`);
      if (type !== t.served) throw new Error(`Content-Type "${type}" is not "${t.served}" at ${url}`);

      if (range !== undefined && !res.headers.get('content-range')?.startsWith(`bytes ${range}/`)) {
        await res.body?.cancel();
        throw new Error(`Content-Range is not "bytes ${range}" at ${url}`);
      }

      const chunks: Uint8Array[] = [];
      let bytes = 0;
      try {
        // Leaving the loop early cancels the stream.
        for await (const chunk of res.body ?? []) {
          bytes += chunk.length;
          if (bytes > t.maxBytes) break;
          chunks.push(chunk);
        }
      } catch (error) {
        throw new Retry(`network error for ${url}: ${String(error)}`);
      }
      if (bytes > t.maxBytes) throw new Error(`body over ${t.maxBytes} bytes at ${url}`);
      return { body: Buffer.concat(chunks), etag: res.headers.get('etag') };
    }
  };

  for (let n = 1; ; n++) {
    try {
      return await attempt();
    } catch (error) {
      if (!(error instanceof Retry) || n === 3) throw error;
      await sleep(error.wait ?? 1000 * 2 ** (n - 1));
    }
  }
}
