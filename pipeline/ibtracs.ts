// Cuts the IBTrACS western Pacific CSV down to the committed pipeline input.
// The file is downloaded by hand; nothing here requests it: node pipeline/ibtracs.ts <csv>
import { createHash } from 'node:crypto';
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { REGION } from '../lib/region.ts';
import { parseCsv } from './adapters/psgc-mirror.ts';

export const COLUMNS = ['SID', 'SEASON', 'NAME', 'ISO_TIME', 'NATURE', 'LAT', 'LON', 'TRACK_TYPE', 'TOKYO_WIND', 'TOKYO_PRES'] as const;
const MAIN = ['main', 'PROVISIONAL', 'US-PROVISIONAL'];
const SPUR = ['spur-merge', 'spur-split', 'spur-other'];
const MARGIN = 3; // degrees around REGION

const within = ([lat, lon]: number[], margin: number): boolean =>
  lat >= REGION.south - margin && lat <= REGION.north + margin && lon >= REGION.west - margin && lon <= REGION.east + margin;

export async function extract(path: string): Promise<{ sha256: string; csv: string }> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);

  let at: number[] | null = null;
  let units = true;
  const storms = new Map<string, { inside: boolean; rows: string[] }>();
  for await (const line of createInterface({ input: createReadStream(path), crlfDelay: Infinity })) {
    const [cells] = parseCsv(line);
    if (!cells) continue;
    if (at === null) {
      at = COLUMNS.map((name) => {
        const i = cells.indexOf(name);
        if (i < 0) throw new Error(`missing CSV column: ${name}`);
        return i;
      });
      continue;
    }
    if (units) {
      units = false;
      continue;
    }
    const kept = at.map((i) => (cells[i] ?? '').trim());
    const type = kept[COLUMNS.indexOf('TRACK_TYPE')];
    if (SPUR.includes(type)) continue;
    if (!MAIN.includes(type)) throw new Error(`unknown TRACK_TYPE: ${type}`);
    const point = [Number(kept[COLUMNS.indexOf('LAT')]), Number(kept[COLUMNS.indexOf('LON')])];
    if (!within(point, MARGIN)) continue;
    if (kept.some((cell) => /[",]/.test(cell))) throw new Error(`cell needs quoting: ${line.slice(0, 80)}`);
    const storm = storms.get(kept[0]) ?? { inside: false, rows: [] };
    storm.inside ||= within(point, 0);
    storm.rows.push(kept.join(','));
    storms.set(kept[0], storm);
  }
  const rows = [...storms.values()].filter((s) => s.inside).flatMap((s) => s.rows);
  return { sha256: hash.digest('hex'), csv: [COLUMNS.join(','), ...rows, ''].join('\n') };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const path = process.argv[2];
  if (!path) throw new Error('usage: node pipeline/ibtracs.ts <csv>');
  const { sha256, csv } = await extract(path);
  mkdirSync(new URL('inputs/', import.meta.url), { recursive: true });
  writeFileSync(new URL('inputs/ibtracs-iloilo.csv', import.meta.url), csv);
  console.log(`original sha256 ${sha256}`);
  console.log(`input sha256 ${createHash('sha256').update(csv).digest('hex')}`);
}
